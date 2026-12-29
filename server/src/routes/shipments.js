import express, { Router } from 'express';
import { z } from 'zod';
import { badRequest } from '../lib/errors.js';
import { pageQuery, paginate } from '../lib/pagination.js';
import * as schemas from '../schemas.js';
import { codeMatches, deliveryCode } from '../services/deliveryOtp.js';
import { forRiderEyes as forRider, STATUSES } from '../services/shipments.js';

const listQuery = pageQuery.extend({
  q: schemas.search,
  status: schemas.anyOr(z.enum([...STATUSES, 'Open'])),
  driverId: schemas.anyOr(z.string().max(40)),
  // Only those where the pin and the address, or the pin and the rider, are far apart
  pin: schemas.anyOr(z.enum(['check'])),
  range: schemas.anyOr(z.enum(['today', 'week', 'month', 'year'])),
});

export const shipmentSearch = (q) =>
  q ? { OR: ['trackingNumber', 'reference', 'sender', 'senderName', 'senderPhone', 'receiverName', 'receiverPhone', 'destination'].map((f) => ({ [f]: { contains: q, mode: 'insensitive' } })) } : {};

/** Start of a period in Nairobi time, wherever the server runs. */
export function rangeStart(range) {
  if (!range) return undefined;
  const offset = 3 * 3_600_000;
  const local = new Date(Date.now() + offset);
  local.setUTCHours(0, 0, 0, 0);
  if (range === 'week') local.setUTCDate(local.getUTCDate() - 6);
  if (range === 'month') local.setUTCMonth(local.getUTCMonth() - 1);
  if (range === 'year') local.setUTCFullYear(local.getUTCFullYear() - 1);
  return new Date(local.getTime() - offset);
}

export function shipmentsRouter({ prisma, config, requireRole, idempotent, limiters, shipments, drivers, dispatch, uploadSignature, uploadPhoto }) {
  const router = Router();
  const admin = requireRole('admin');
  const rider = requireRole('driver');

  const list = async (req, res) => {
    const { q, status, driverId, range, pin, ...page } = listQuery.parse(req.query);
    const since = rangeStart(range);
    res.json(await paginate(prisma.shipment, {
      page,
      where: {
        ...shipmentSearch(q),
        ...(pin && { AND: [{ OR: [{ pinIssue: { in: ['pickup', 'delivery'] } }, { deliveredOffKm: { not: null } }] }] }),
        ...(status && { status: status === 'Open' ? { notIn: ['Delivered', 'Failed'] } : status }),
        ...(driverId && { driverId: driverId === 'unassigned' ? null : driverId }),
        ...(since && { createdAt: { gte: since } }),
      },
      include: { driver: { select: { id: true, name: true } } },
    }));
  };
  router.get('/', admin, list);
  router.get('/list-all', admin, list); // the path used before pagination

  router.get('/:id', requireRole(), async (req, res) => {
    const shipment = await shipments.visibleTo(req.actor, req.params.id, { drivers });
    if (req.actor.role === 'driver') return res.json(forRider(shipment));
    const driver = shipment.driverId
      ? await prisma.driver.findUnique({ where: { id: shipment.driverId }, select: { id: true, name: true, lastLat: true, lastLng: true, lastHeading: true, lastLocationAt: true } })
      : null;
    const active = shipment.status === 'In Transit';
    if (req.actor.role !== 'admin') { // between us and the rider
      delete shipment.riderPay;
      delete shipment.riderKm;
      delete shipment.deliveredOffKm;
    }
    res.json({ ...shipment, driver, deliveryCode: active ? deliveryCode(config.DELIVERY_OTP_SECRET, shipment.id) : null });
  });

  router.post('/', admin, idempotent, async (req, res) => {
    const body = schemas.adminCreateShipment.parse(req.body);
    const sender = body.sender || body.senderName;
    if (!sender) throw badRequest('VALIDATION_FAILED', 'Enter the sender name.');
    res.status(201).json(await shipments.create(req, { ...body, sender, senderName: body.senderName || sender }));
  });

  router.post('/assign', admin, idempotent, async (req, res) => {
    const { shipmentIds, driverId } = schemas.bulkAssign.parse(req.body);
    res.json(await dispatch.assign(req, shipmentIds, driverId));
  });

  router.post('/:id/return', admin, idempotent, async (req, res) => {
    res.status(201).json(await shipments.returnToSender(req, req.params.id));
  });

  router.get('/:id/suggested-drivers', admin, async (req, res) => {
    res.json(await dispatch.suggest(await shipments.visibleTo(req.actor, req.params.id, { drivers })));
  });

  router.put('/:id', admin, idempotent, async (req, res) => {
    res.json(await shipments.adminUpdate(req, req.params.id, schemas.adminUpdateShipment.parse(req.body)));
  });

  router.delete('/:id', admin, async (req, res) => {
    await shipments.remove(req, req.params.id);
    res.status(204).end();
  });

  // --- Rider actions ---
  router.post('/:id/accept', rider, idempotent, async (req, res) => {
    res.json(forRider(await shipments.accept(req, await drivers.current(req.actor), req.params.id, schemas.acceptShipment.parse(req.body ?? {}))));
  });

  router.put('/:id/secure', rider, idempotent, async (req, res) => {
    const body = schemas.riderUpdateShipment.parse(req.body);
    res.json(forRider(await shipments.riderUpdate(req, await drivers.current(req.actor), req.params.id, body)));
  });

  router.post('/:id/signature', rider, express.json({ limit: '3mb' }), idempotent, async (req, res) => {
    const { signature, occurredAt } = schemas.signatureUpload.parse(req.body);
    const shipment = await shipments.forRider(req.params.id, await drivers.current(req.actor));
    if (shipment.status === 'In Transit') shipments.assertCollected(shipment); // before anything is uploaded
    if (!['In Transit', 'Delivered'].includes(shipment.status) || shipment.podMethod) {
      return res.json(forRider(await shipments.complete(req, shipment, {}))); // rejects, or repeats the earlier result
    }
    const signatureUrl = await uploadSignature(signature, shipment.trackingNumber);
    res.json(forRider(await shipments.complete(req, shipment, { signatureUrl, podMethod: 'signature' }, occurredAt)));
  });

  // For packages left with a guard, neighbour or reception
  router.post('/:id/photo', rider, express.json({ limit: '3mb' }), idempotent, async (req, res) => {
    const { photo, receivedBy, occurredAt } = schemas.photoUpload.parse(req.body);
    const shipment = await shipments.forRider(req.params.id, await drivers.current(req.actor));
    if (shipment.status !== 'In Transit') return res.json(forRider(await shipments.complete(req, shipment, {}))); // rejects, or repeats the earlier result
    shipments.assertCollected(shipment);
    const photoUrl = await uploadPhoto(photo, shipment.trackingNumber);
    res.json(forRider(await shipments.complete(req, shipment, { photoUrl, receivedBy, podMethod: 'photo' }, occurredAt)));
  });

  router.post('/:id/verify-code', rider, limiters.otp, async (req, res) => {
    const { code } = z.object({ code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code') }).parse(req.body);
    const shipment = await shipments.forRider(req.params.id, await drivers.current(req.actor));
    if (!codeMatches(config.DELIVERY_OTP_SECRET, shipment.id, code)) {
      throw badRequest('WRONG_CODE', "That code doesn't match. Check it with the customer, or capture a signature.");
    }
    res.json(forRider(await shipments.complete(req, shipment, { podMethod: 'otp' })));
  });

  return router;
}
