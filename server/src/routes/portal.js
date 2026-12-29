import { Router } from 'express';
import { z } from 'zod';
import { badRequest } from '../lib/errors.js';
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
  specialInstructions: true, failureReason: true, signatureUrl: true, photoUrl: true, receivedBy: true, podMethod: true, arrivedAt: true, deliveredAt: true, createdAt: true, updatedAt: true,
};

export function portalRouter({ prisma, config, requireRole, idempotent, limiters, customers, drivers, shipments, payments, pricing }) {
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

  router.post('/quote', customer, limiters.geocoding, async (req, res) => {
    res.json(await pricing.quote(schemas.quoteRequest.parse(req.body)) ?? { amount: null, distanceKm: null });
  });

  router.post('/my-shipments', customer, limiters.payments, idempotent, async (req, res) => {
    const { mpesaNumber, quotedAmount, ...body } = schemas.customerCreateShipment.parse(req.body);
    // Check before creating anything, so a typo doesn't leave a stray shipment
    if (body.paymentMethod === 'Prepaid' && !normalizeKenyanPhone(mpesaNumber)) {
      throw badRequest('INVALID_PHONE', 'Enter a valid Safaricom number, for example 0712345678.');
    }
    await pricing.assertQuoted(body, quotedAmount);
    const me = await customers.ensure(req.actor.userId);
    const shipment = await shipments.create(req, {
      ...body,
      customerId: me.id,
      sender: body.sender || me.shopName,
      senderName: body.senderName || me.shopName,
      senderEmail: body.senderEmail || me.email,
    });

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
