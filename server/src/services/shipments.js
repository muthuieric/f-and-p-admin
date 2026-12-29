import { randomInt } from 'node:crypto';
import { sendDeliveryConfirmation } from '../email.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { distanceMeters } from '../lib/geo.js';
import { logger } from '../lib/logger.js';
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

const OFF_PIN_M = 5000;
const OFF_WINDOW_MS = 10 * 60_000;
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
  return { arrivedAt: null, deliveredAt: null, podMethod: null, signatureUrl: null, photoUrl: null, receivedBy: null, riderPay: null, riderKm: null, deliveredOffKm: null, failedFrom: null, ...(to === 'Pending' && { acceptedAt: null }) };
};

export const RIDER_FIELDS = {
  id: true, trackingNumber: true, status: true, paymentStatus: true, paymentMethod: true, amountDue: true, amountPaid: true,
  mpesaReceipt: true, sender: true, senderName: true, senderPhone: true, pickupAddress: true, pickupLat: true, pickupLng: true,
  receiverName: true, receiverPhone: true, destination: true, destLat: true, destLng: true, packageType: true, weight: true,
  specialInstructions: true, failureReason: true, signatureUrl: true, photoUrl: true, receivedBy: true, podMethod: true, acceptedAt: true, arrivedAt: true,
  deliveredAt: true, driverId: true, pickupFrom: true, pickupTo: true, deliverFrom: true, deliverTo: true, pinnedByReceiver: true,
  goodsAmount: true, goodsStatus: true, goodsReceipt: true, returnOfId: true, createdAt: true, updatedAt: true,
};

const FORGET_MS = 24 * 3_600_000;
/** What a rider sees. Once a job is over, they no longer need to reach the customer or get past the gate. */
export function forRiderEyes(s) {
  const over = ['Delivered', 'Failed'].includes(s.status) && Date.now() - s.updatedAt.getTime() > FORGET_MS;
  const row = Object.fromEntries(Object.keys(RIDER_FIELDS).map((k) => [k, s[k]]));
  return over ? { ...row, receiverPhone: null, senderPhone: null, specialInstructions: null, destLat: null, destLng: null, pickupLat: null, pickupLng: null } : row;
}

export function createShipmentService({ prisma, config, realtime, cache, alerts, sms, pricing, riderPay, notify = sendDeliveryConfirmation }) {
  const changed = (shipment) => {
    cache.invalidate('dashboard:');
    cache.invalidate(`track:${shipment.trackingNumber}`);
    realtime.shipmentUpdated(shipment);
  };

  /** How far the rider was from the pin at delivery, in km. Null when that is close, or not known. */
  async function awayFromPin({ driverId, destLat, destLng }, at) {
    if (!driverId || destLat == null) return null;
    try {
      const seen = await prisma.location.findFirst({
        where: { driverId, createdAt: { gte: new Date(at.getTime() - OFF_WINDOW_MS) }, recordedAt: { gte: new Date(at.getTime() - OFF_WINDOW_MS), lte: new Date(at.getTime() + 60_000) } },
        orderBy: { recordedAt: 'desc' },
        select: { latitude: true, longitude: true },
      });
      const away = seen && distanceMeters({ lat: seen.latitude, lng: seen.longitude }, { lat: destLat, lng: destLng });
      return away > OFF_PIN_M ? Math.round(away / 100) / 10 : null;
    } catch (error) {
      logger.error('delivery position check failed', { error }); // must not stop the delivery
      return null;
    }
  }

  /** Our price would never be collected in these cases. */
  function assertMethod(method, { goodsAmount, customerId }) {
    if (method === 'Deduct' && !goodsAmount) throw badRequest('GOODS_REQUIRED', 'There is no money to take the price from on this shipment.');
    if (method === 'Account' && !customerId) throw badRequest('NO_CUSTOMER', 'Only shipments booked by a customer can go on a monthly account.');
  }

  /** `check` runs in the same transaction, for rules that parallel bookings could slip past. */
  async function create(ctx, input, check) {
    assertMethod(input.paymentMethod, input);
    // A price typed by dispatch always wins. A pin in the wrong place gives no price.
    const data = input.amountDue == null && !input.pinIssue ? { ...input, amountDue: (await pricing.quote(input))?.amount ?? null } : input;
    const shipment = await prisma.$transaction(async (tx) => {
      await check?.(tx);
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
    const pay = to === 'Delivered' && shipment.driverId ? await riderPay.forDelivery(shipment) : { riderPay: null, riderKm: null };
    // Dispatch may mark a job delivered later, from the office. Only the rider's own tap says where it was.
    const deliveredOffKm = to === 'Delivered' && ctx.actor?.role === 'driver' ? await awayFromPin(shipment, at) : null;
    const updated = await prisma.$transaction(async (tx) => {
      const { count } = await tx.shipment.updateMany({
        where: { id: shipment.id, status: shipment.status },
        data: { ...extra, status: to, ...(to === 'Delivered' && { ...pay, deliveredOffKm }), ...(to === 'Failed' && { failedFrom: shipment.status }), ...(to === 'Delivered' && { deliveredAt: at, failureReason: null }) },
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
    if (to === 'Collected') sms.collected(updated, at);
    if (to === 'In Transit') sms.onTheWay(updated, at);
    if (to === 'Failed' && shipment.status !== 'Pending') sms.failed(updated, at);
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
    if (status === 'Delivered') {
      if (!config.ALLOW_OLD_DRIVER_APP) throw conflict('PROOF_REQUIRED', 'Capture a signature, code or photo to finish this delivery. If you see this after scanning, update the app.');
      assertCollected(shipment);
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

  /** The shop loses its goods if they are handed over unpaid. Dispatch can still override this. */
  function assertCollected(s) {
    if (s.goodsAmount && s.goodsStatus !== 'Paid') throw conflict('GOODS_NOT_PAID', `Collect KES ${s.goodsAmount.toLocaleString('en-KE')} for the shop before you hand this over.`);
  }

  /** Attaches proof of delivery, completing the delivery if it is still open. */
  async function complete(ctx, shipment, proof, occurredAt) {
    if (shipment.status === 'In Transit') assertCollected(shipment);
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

  async function adminUpdate(ctx, id, { status, pinChecked, ...data }) {
    const before = await prisma.shipment.findUnique({ where: { id } });
    if (!before) throw notFound('Shipment');
    if (data.amountDue !== undefined && before.paymentStatus === 'Paid' && Number(data.amountDue) !== Number(before.amountDue)) {
      throw conflict('ALREADY_PAID', "The price can't change after payment.");
    }
    // A new rider has to accept the job; a new destination has to be reached again
    if (data.driverId !== undefined && data.driverId !== before.driverId) data.acceptedAt = null;
    if (data.destination !== undefined && data.destination !== before.destination) {
      data.arrivedAt = null;
      Object.assign(data, { pinnedByReceiver: false, anchorLat: null, anchorLng: null });
      data.destLat ??= null;
      data.destLng ??= null;
    }
    if (data.pickupAddress !== undefined && data.pickupAddress !== before.pickupAddress) {
      data.pickupLat ??= null;
      data.pickupLng ??= null;
    }
    // Dispatch has looked at it: by saying so, by setting a price, or by moving the pin
    const moved = ['pickupLat', 'pickupLng', 'destLat', 'destLng'].some((k) => data[k] !== undefined && data[k] !== before[k]);
    if (pinChecked) data.deliveredOffKm = null;
    if (before.pinIssue && (pinChecked || moved || data.amountDue != null)) {
      Object.assign(data, { pinIssue: null, pinIssueKm: null });
      if (before.amountDue == null && data.amountDue == null) data.amountDue = (await pricing.quote({ ...before, ...data }))?.amount ?? null;
    }
    if (data.paymentMethod !== undefined && data.paymentMethod !== before.paymentMethod) assertMethod(data.paymentMethod, before);
    // The shop's money already covers our price
    if (data.amountDue != null && before.paymentMethod === 'Deduct' && before.goodsStatus === 'Paid') data.paymentStatus = 'Paid';
    if (data.paymentMethod !== undefined && data.paymentMethod !== before.paymentMethod && (before.invoiceId || before.payoutId || before.goodsStatus === 'Paid')) {
      throw conflict('MONEY_SETTLED', "The way to pay can't change after money has moved.");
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

  /** Sends a failed delivery out again. The package waits where it was, without a rider. */
  async function retry(ctx, shipment, when) {
    const to = shipment.failedFrom === 'Pending' ? 'Pending' : 'Warehouse';
    return transition(ctx, shipment, to, { ...reopened(shipment, to), failureReason: null, driverId: null, retries: { increment: 1 }, deliverFrom: when.from, deliverTo: when.to });
  }

  /** Books the way back to the sender as a shipment of its own, with its own label. */
  async function returnToSender(ctx, id) {
    const s = await prisma.shipment.findUnique({ where: { id }, include: { returnedBy: { select: { id: true } } } });
    if (!s) throw notFound('Shipment');
    if (s.status !== 'Failed' || s.failedFrom === 'Pending') throw conflict('CANNOT_RETURN', 'Only a package that was collected and could not be delivered can be returned.');
    if (s.returnedBy) throw conflict('ALREADY_RETURNED', 'This package is already on its way back.');
    if (s.returnOfId) throw conflict('CANNOT_RETURN', 'This is already a return. Reopen it to try again.');
    if (!s.pickupAddress) throw conflict('NO_ADDRESS', 'There is no pickup address to return this to. Create a shipment by hand.');
    return create(ctx, {
      returnOfId: s.id, status: 'Warehouse', customerId: s.customerId, reference: s.reference,
      sender: s.sender, senderEmail: s.senderEmail, senderName: s.receiverName, senderPhone: s.receiverPhone,
      pickupAddress: s.destination, pickupLat: s.destLat, pickupLng: s.destLng,
      receiverName: s.senderName ?? s.sender, receiverPhone: s.senderPhone, destination: s.pickupAddress, destLat: s.pickupLat, destLng: s.pickupLng,
      packageType: s.packageType, weight: s.weight, declaredValue: s.declaredValue, specialInstructions: `Return of ${s.trackingNumber}`,
      paymentMethod: s.paymentMethod === 'Account' ? 'Account' : 'COD',
      pinIssue: { pickup: 'delivery', delivery: 'pickup' }[s.pinIssue] ?? null, pinIssueKm: s.pinIssueKm,
    });
  }

  async function remove(ctx, id) {
    const shipment = await prisma.shipment.findUnique({ where: { id } });
    if (!shipment) throw notFound('Shipment');
    if (shipment.goodsStatus === 'Paid' || shipment.invoiceId) throw conflict('HAS_MONEY', "This shipment holds a shop's money or is on an invoice, so it has to be kept.");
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

  return { create, retry, returnToSender, assertCollected, riderUpdate, accept, complete, adminUpdate, remove, forRider, visibleTo };
}
