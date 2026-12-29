import { Router } from 'express';
import { z, ZodError } from 'zod';
import { ApiError, badRequest } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { pageQuery, paginate } from '../lib/pagination.js';
import { normalizeKenyanPhone } from '../lib/phone.js';
import * as schemas from '../schemas.js';
import { deliveryCode } from '../services/deliveryOtp.js';
import { STATUSES } from '../services/shipments.js';
import { shipmentSearch } from './shipments.js';

const CUSTOMER_FIELDS = {
  id: true, trackingNumber: true, status: true, paymentStatus: true, paymentMethod: true, amountDue: true, amountPaid: true, mpesaReceipt: true,
  sender: true, senderName: true, pickupAddress: true, receiverName: true, receiverPhone: true, destination: true, packageType: true, weight: true,
  specialInstructions: true, failureReason: true, signatureUrl: true, photoUrl: true, receivedBy: true, podMethod: true, arrivedAt: true, deliveredAt: true, pickupLat: true, pickupLng: true, destLat: true, destLng: true, senderPhone: true,
  pickupFrom: true, pickupTo: true, deliverFrom: true, deliverTo: true, goodsAmount: true, goodsStatus: true, declaredValue: true, reference: true, failedFrom: true,
  returnOfId: true, rating: true, paidAt: true, returnedBy: { select: { trackingNumber: true } }, claim: { select: { status: true } }, createdAt: true, updatedAt: true,
};

export function portalRouter({ prisma, config, requireRole, idempotent, limiters, customers, drivers, shipments, payments, pricing, booking }) {
  const router = Router();
  const customer = requireRole('customer', 'admin');

  router.get('/my-shipments', customer, async (req, res) => {
    const { q, status, ...page } = pageQuery.extend({ q: schemas.search, status: schemas.anyOr(z.enum(STATUSES)) }).parse(req.query);
    const me = await customers.ensure(req.actor.userId);
    const result = await paginate(prisma.shipment, {
      page,
      where: { customerId: me.id, ...shipmentSearch(q), ...(status && { status }) },
      select: CUSTOMER_FIELDS,
    });
    res.json({
      ...result,
      data: result.data.map((s) => ({ ...s, deliveryCode: s.status === 'In Transit' ? deliveryCode(config.DELIVERY_OTP_SECRET, s.id) : null })),
    });
  });

  router.post('/quote', customer, limiters.geocoding, limiters.maps, async (req, res) => {
    res.json(await pricing.quote(schemas.quoteRequest.parse(req.body)) ?? { amount: null, distanceKm: null });
  });

  router.post('/my-shipments', customer, limiters.payments, limiters.maps, idempotent, async (req, res) => {
    const { mpesaNumber, ...body } = schemas.customerCreateShipment.parse(req.body);
    // Check before creating anything, so a typo doesn't leave a stray shipment
    if (body.paymentMethod === 'Prepaid' && !normalizeKenyanPhone(mpesaNumber)) {
      throw badRequest('INVALID_PHONE', 'Enter a valid Safaricom number, for example 0712345678.');
    }
    const shipment = await booking.book(req, await customers.ensure(req.actor.userId), body);

    const result = { success: true, trackingNumber: shipment.trackingNumber, shipmentId: shipment.id };
    if (body.paymentMethod === 'Prepaid') {
      try {
        const payment = await payments.requestPayment(req, shipment, mpesaNumber);
        result.checkoutRequestId = payment.checkoutRequestId;
        result.amount = payment.amount;
      } catch (error) {
        // The shipment stands; the customer can pay again from the portal
        if (!error.code || !error.status) logger.error('prepaid prompt failed', { correlationId: req.correlationId, error });
        result.paymentError = error.status ? error.message : 'The payment could not be started. You can pay from the portal.';
      }
    }
    res.status(201).json(result);
  });

  // Each row is booked or refused by itself, so one typo doesn't stop the rest
  router.post('/bulk', customer, limiters.payments, limiters.maps, idempotent, async (req, res) => {
    const { shipments: rows } = z.object({ shipments: z.array(z.record(z.string(), z.unknown())).min(1).max(50) }).parse(req.body);
    const me = await customers.ensure(req.actor.userId);
    const results = [];
    for (const row of rows) {
      try {
        const { mpesaNumber: _unused, ...body } = schemas.customerCreateShipment.parse(row);
        results.push({ trackingNumber: (await booking.book(req, me, body)).trackingNumber });
      } catch (error) {
        if (error instanceof ZodError) results.push({ error: `${error.issues[0].path.join('.')}: ${error.issues[0].message}` });
        else if (error instanceof ApiError) results.push({ error: error.message });
        else {
          logger.error('bulk row failed', { correlationId: req.correlationId, error });
          results.push({ error: 'Something went wrong with this row. Try it again.' });
        }
      }
    }
    res.json({ results });
  });

  router.post('/my-shipments/:id/return', customer, idempotent, async (req, res) => {
    const shipment = await shipments.visibleTo(req.actor, req.params.id, { drivers });
    const back = await shipments.returnToSender(req, shipment.id);
    res.status(201).json({ trackingNumber: back.trackingNumber });
  });

  router.get('/status/:id', customer, async (req, res) => {
    const shipment = await shipments.visibleTo(req.actor, req.params.id, { drivers });
    const latest = await prisma.payment.findFirst({ where: { shipmentId: shipment.id }, orderBy: { createdAt: 'desc' }, select: { resultDesc: true } });
    res.json({
      trackingNumber: shipment.trackingNumber,
      amountDue: shipment.amountDue,
      paymentStatus: shipment.paymentStatus,
      mpesaReceipt: shipment.mpesaReceipt,
      failureReason: shipment.paymentStatus === 'Failed' ? latest?.resultDesc ?? null : null,
    });
  });

  return router;
}
