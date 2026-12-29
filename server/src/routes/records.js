import { Router } from 'express';
import { z } from 'zod';
import { pageQuery, paginate } from '../lib/pagination.js';
import * as schemas from '../schemas.js';

// Money that a person should look at: a wrong amount, a missing receipt, or no answer after an hour
const TO_CHECK = () => ({ AND: [{ OR: [{ status: 'Mismatch' }, { status: 'Paid', mpesaReceipt: null }, { status: 'Pending', createdAt: { lt: new Date(Date.now() - 3_600_000) } }] }] });

/** Read-only lists for dispatch: payments and the audit log. */
export function paymentsRouter({ prisma, requireRole }) {
  const router = Router();
  router.get('/', requireRole('admin'), async (req, res) => {
    const { q, status, ...page } = pageQuery.extend({
      q: schemas.search,
      status: schemas.anyOr(z.enum(['Pending', 'Paid', 'Failed', 'Mismatch', 'Check'])),
    }).parse(req.query);
    const match = { contains: q, mode: 'insensitive' };
    res.json(await paginate(prisma.payment, {
      page,
      where: { ...(status === 'Check' ? TO_CHECK() : status && { status }), ...(q && { OR: [{ trackingNumber: match }, { mpesaReceipt: match }, { phoneNumber: match }] }) },
      omit: { initiatedBy: true },
    }));
  });
  return router;
}

export function auditRouter({ prisma, requireRole }) {
  const router = Router();
  router.get('/', requireRole('admin'), async (req, res) => {
    const { entityType, entityId, ...page } = pageQuery.extend({
      entityType: schemas.anyOr(z.enum(['shipment', 'driver', 'vehicle', 'route', 'user', 'payment', 'setting', 'customer', 'payout', 'invoice', 'claim', 'api_key'])),
      entityId: z.string().max(200).optional(),
    }).parse(req.query);
    res.json(await paginate(prisma.auditLog, { page, where: { ...(entityType && { entityType }), ...(entityId && { entityId }) } }));
  });
  return router;
}
