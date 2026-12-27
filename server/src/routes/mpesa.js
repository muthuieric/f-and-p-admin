import { timingSafeEqual, createHash } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { logger } from '../lib/logger.js';
import * as schemas from '../schemas.js';

const SAFARICOM_IPS = new Set([
  '196.201.214.200', '196.201.214.206', '196.201.213.114',
  '196.201.214.207', '196.201.214.208', '196.201.213.44',
  '196.201.212.127', '196.201.212.138', '196.201.212.129',
  '196.201.212.136', '196.201.212.74', '196.201.212.69',
]);

const callbackBody = z.object({
  Body: z.object({
    stkCallback: z.object({
      CheckoutRequestID: z.string().min(1).max(200),
      ResultCode: z.coerce.number().int(),
      ResultDesc: z.string().max(500).default(''),
      CallbackMetadata: z.object({ Item: z.array(z.object({ Name: z.string(), Value: z.union([z.string(), z.number()]).optional() })).max(20) }).optional(),
    }),
  }),
});

const sha = (v) => createHash('sha256').update(String(v ?? '')).digest();
export const secretMatches = (given, expected) => Boolean(expected) && timingSafeEqual(sha(given), sha(expected));

export function mpesaRouter({ config, requireRole, idempotent, limiters, shipments, drivers, payments }) {
  const router = Router();

  router.post('/stkpush', requireRole(), limiters.payments, idempotent, async (req, res) => {
    const { shipmentId, phoneNumber } = schemas.paymentRequest.parse(req.body);
    const shipment = await shipments.visibleTo(req.actor, shipmentId, { drivers });
    res.json({ success: true, ...(await payments.requestPayment(req, shipment, phoneNumber)) });
  });

  // Daraja does not sign callbacks. We authenticate them with a secret that only
  // Safaricom receives (in the callback URL) and, in production, their IP addresses.
  router.post('/callback', async (req, res) => {
    const ip = (req.ip ?? '').replace(/^::ffff:/, '');
    if (!secretMatches(req.query.secret, config.MPESA_CALLBACK_SECRET) || (config.MPESA_ENFORCE_IP && !SAFARICOM_IPS.has(ip))) {
      logger.warn('mpesa callback rejected', { correlationId: req.correlationId, ip });
      return res.status(403).json({ ResultCode: 1, ResultDesc: 'Rejected' });
    }
    const parsed = callbackBody.safeParse(req.body);
    if (!parsed.success) {
      logger.warn('mpesa callback malformed', { correlationId: req.correlationId });
      return res.status(400).json({ ResultCode: 1, ResultDesc: 'Malformed' });
    }
    const outcome = await payments.applyCallback(req, parsed.data.Body.stkCallback);
    logger.info('mpesa callback', { correlationId: req.correlationId, outcome });
    res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  });

  return router;
}
