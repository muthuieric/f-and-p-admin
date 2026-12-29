import { randomInt } from 'node:crypto';
import { sendDeliveryConfirmation } from '../email.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { audit } from './audit.js';

export const STATUSES = ['Pending', 'Collected', 'Warehouse', 'In Transit', 'Delivered', 'Failed'];

// What a rider may do. Dispatch can override any status from the admin panel.
const RIDER_TRANSITIONS = {
  Pending: ['Collected', 'Failed'],
  Collected: ['Warehouse', 'In Transit', 'Failed'],
  Warehouse: ['In Transit', 'Failed'],
  'In Transit': ['Delivered', 'Failed'],
  Delivered: [],
  Failed: [],
};
export const canRiderMove = (from, to) => RIDER_TRANSITIONS[from]?.includes(to) ?? false;

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // no 0/O, 1/I/L
export const newTrackingNumber = () => `FP${Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;

const MAX_OFFLINE_MS = 7 * 24 * 3_600_000;
/**
 * When a rider's action really happened. Phones without a signal send it later.
 * The phone's clock can be wrong, so an impossible time is replaced by now.
 */
export function happenedAt(shipment, claimed, now = new Date()) {
  if (!claimed || claimed > now || now - claimed > MAX_OFFLINE_MS) return now;
  return claimed < (shipment.acceptedAt ?? shipment.createdAt) ? now : claimed;
}
/** Audit rows are dated on arrival, so note the real time if it was much earlier. */
const lateNote = (at) => (Date.now() - at > 60_000 ? { occurredAt: at } : {});

/** Clears what the earlier attempt recorded when dispatch reopens a finished job. */
const reopened = (before, to) => {
  if (!['Delivered', 'Failed'].includes(before.status) || ['Delivered', 'Failed'].includes(to)) return {};
  return { arrivedAt: null, deliveredAt: null, podMethod: null, signatureUrl: null, photoUrl: null, receivedBy: null, ...(to === 'Pending' && { acceptedAt: null }) };
};

export const RIDER_FIELDS = {
  id: true, trackingNumber: true, status: true, paymentStatus: true, paymentMethod: true, amountDue: true, amountPaid: true,
  mpesaReceipt: true, sender: true, senderName: true, senderPhone: true, pickupAddress: true, pickupLat: true, pickupLng: true,
  receiverName: true, receiverPhone: true, destination: true, destLat: true, destLng: true, packageType: true, weight: true,
  specialInstructions: true, failureReason: true, signatureUrl: true, photoUrl: true, receivedBy: true, podMethod: true, acceptedAt: true, arrivedAt: true,
  deliveredAt: true, driverId: true, createdAt: true, updatedAt: true,
};

export function createShipmentService({ prisma, realtime, cache, alerts, sms, pricing, notify = sendDeliveryConfirmation }) {
  const changed = (shipment) => {
    cache.invalidate('dashboard:');
    cache.invalidate(`track:${shipment.trackingNumber}`);
    realtime.shipmentUpdated(shipment);
  };

  async function create(ctx, input) {
    // A price typed by dispatch always wins
    const data = input.amountDue == null ? { ...input, amountDue: (await pricing.quote(input))?.amount ?? null } : input;
    const shipment = await prisma.$transaction(async (tx) => {
      const row = await tx.shipment.create({ data: { ...data, trackingNumber: newTrackingNumber() } });
      await audit(tx, ctx, 'shipment.created', 'shipment', row.id, { status: row.status });
      return row;
    });
    changed(shipment);
    alerts.shipmentChanged(null, shipment);
    return shipment;
  }

  /** Changes status only if it is still `from`, so two people can't overwrite each other. */
  async function transition(ctx, shipment, to, extra = {}, at = new Date()) {
    const updated = await prisma.$transaction(async (tx) => {
      const { count } = await tx.shipment.updateMany({
        where: { id: shipment.id, status: shipment.status },
        data: { ...extra, status: to, ...(to === 'Delivered' && { deliveredAt: at, failureReason: null }) },
      });
      if (!count) throw conflict('STATUS_CHANGED', 'This shipment was just updated by someone else. Refresh and try again.');
      await audit(tx, ctx, 'shipment.status_changed', 'shipment', shipment.id, {
        from: shipment.status,
        to,
        ...lateNote(at),
        // Reopening clears the proof from the shipment, so this is the only record of it
        ...(shipment.podMethod && extra.podMethod === null && { previousProof: { method: shipment.podMethod, signatureUrl: shipment.signatureUrl, photoUrl: shipment.photoUrl, receivedBy: shipment.receivedBy, deliveredAt: shipment.deliveredAt } }),
      });
      return tx.shipment.findUnique({ where: { id: shipment.id } });
    });
    changed(updated);
    if (to === 'In Transit') sms.onTheWay(updated, at);
    if (to === 'Delivered' && updated.podMethod === 'photo') sms.leftWith(updated, at);
    if (to === 'Delivered' && updated.senderEmail) void notify(updated.senderEmail, updated.trackingNumber, updated.receiverName);
    return updated;
  }

  async function forRider(id, driver) {
    const shipment = await prisma.shipment.findUnique({ where: { id } });
    // Same answer whether it is missing or someone else's, so ids can't be probed
    if (!shipment || shipment.driverId !== driver.id) throw notFound('Shipment');
    return shipment;
  }

  async function riderUpdate(ctx, driver, id, { status, failureReason, occurredAt }) {
    const shipment = await forRider(id, driver);
    if (shipment.status === status) return shipment; // a retry of something already done
    if (!canRiderMove(shipment.status, status)) {
      throw conflict('INVALID_TRANSITION', `A ${shipment.status} shipment can't be marked ${status}.`);
    }
    if (status === 'Failed' && !failureReason) throw badRequest('REASON_REQUIRED', 'Give a reason for the failed delivery.');
    const at = happenedAt(shipment, occurredAt);
    return transition(ctx, shipment, status, {
      failureReason: status === 'Failed' ? failureReason : null,
      ...(!shipment.acceptedAt && { acceptedAt: at }),
    }, at);
  }

  async function accept(ctx, driver, id, { occurredAt } = {}) {
    const shipment = await forRider(id, driver);
    if (shipment.acceptedAt) return shipment;
    if (shipment.status !== 'Pending') throw conflict('INVALID_TRANSITION', 'Only pending jobs can be accepted.');
    const at = happenedAt(shipment, occurredAt);
    const updated = await prisma.$transaction(async (tx) => {
      // Dispatch may have moved or closed the job since it was read above
      const { count } = await tx.shipment.updateMany({ where: { id, driverId: driver.id, status: 'Pending', acceptedAt: null }, data: { acceptedAt: at } });
      if (!count) throw conflict('STATUS_CHANGED', 'This job was just changed. Refresh and try again.');
      await audit(tx, ctx, 'shipment.accepted', 'shipment', id, lateNote(at));
      return tx.shipment.findUnique({ where: { id } });
    });
    changed(updated);
    return updated;
  }

  /** Attaches proof of delivery, completing the delivery if it is still open. */
  async function complete(ctx, shipment, proof, occurredAt) {
    if (shipment.status === 'In Transit') return transition(ctx, shipment, 'Delivered', proof, happenedAt(shipment, occurredAt));
    // Older app builds mark Delivered first and upload the signature afterwards
    if (shipment.status === 'Delivered' && !shipment.podMethod) {
      const updated = await prisma.$transaction(async (tx) => {
        const row = await tx.shipment.update({ where: { id: shipment.id }, data: proof });
        await audit(tx, ctx, 'shipment.pod_added', 'shipment', shipment.id, { method: proof.podMethod });
        return row;
      });
      changed(updated);
      return updated;
    }
    if (shipment.status === 'Delivered') return shipment;
    throw conflict('INVALID_TRANSITION', `Proof of delivery can't be added while the shipment is ${shipment.status}.`);
  }

  async function adminUpdate(ctx, id, { status, ...data }) {
    const before = await prisma.shipment.findUnique({ where: { id } });
    if (!before) throw notFound('Shipment');
    if (data.amountDue !== undefined && before.paymentStatus === 'Paid' && Number(data.amountDue) !== Number(before.amountDue)) {
      throw conflict('ALREADY_PAID', "The price can't change after payment.");
    }
    // A new rider has to accept the job; a new destination has to be reached again
    if (data.driverId !== undefined && data.driverId !== before.driverId) data.acceptedAt = null;
    if (data.destination !== undefined && data.destination !== before.destination) {
      data.arrivedAt = null;
      data.destLat ??= null;
      data.destLng ??= null;
    }
    if (data.pickupAddress !== undefined && data.pickupAddress !== before.pickupAddress) {
      data.pickupLat ??= null;
      data.pickupLng ??= null;
    }
    const fields = Object.keys(data).filter((k) => String(data[k] ?? '') !== String(before[k] ?? ''));

    let after = before;
    if (fields.length) {
      after = await prisma.$transaction(async (tx) => {
        const row = await tx.shipment.update({ where: { id }, data });
        await audit(tx, ctx, 'shipment.updated', 'shipment', id, { fields }); // names only, no personal data
        return row;
      });
    }
    if (status && status !== before.status) {
      after = await transition(ctx, before, status, { ...(status !== 'Failed' && { failureReason: null }), ...reopened(before, status) });
    } else if (fields.length) {
      changed(after);
    }
    if (before.driverId && before.driverId !== after.driverId) realtime.driverTasksChanged(before.driverId);
    alerts.shipmentChanged(before, after);
    return after;
  }

  async function remove(ctx, id) {
    const shipment = await prisma.shipment.findUnique({ where: { id } });
    if (!shipment) throw notFound('Shipment');
    await prisma.$transaction([
      prisma.shipment.delete({ where: { id } }),
      audit(prisma, ctx, 'shipment.deleted', 'shipment', id, { trackingNumber: shipment.trackingNumber, status: shipment.status }),
    ]);
    changed({ ...shipment, status: 'Deleted' });
    alerts.shipmentChanged(shipment, null);
  }

  /** Loads a shipment if this user may see it. */
  async function visibleTo(actor, id, { drivers }) {
    if (actor.role === 'driver') return forRider(id, await drivers.current(actor));
    const shipment = await prisma.shipment.findUnique({ where: { id }, include: { customer: { select: { clerkId: true } } } });
    if (!shipment || (actor.role !== 'admin' && shipment.customer?.clerkId !== actor.userId)) throw notFound('Shipment');
    const { customer: _customer, ...rest } = shipment;
    return rest;
  }

  return { create, riderUpdate, accept, complete, adminUpdate, remove, forRider, visibleTo };
}
