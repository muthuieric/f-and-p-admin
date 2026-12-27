import { Router } from 'express';
import { z } from 'zod';
import { pageQuery, paginate } from '../lib/pagination.js';
import * as schemas from '../schemas.js';

/** Read-only lists for dispatch: payments and the audit log. */
export function paymentsRouter({ prisma, requireRole }) {
  const router = Router();
  router.get('/', requireRole('admin'), async (req, res) => {
    const { q, status, ...page } = pageQuery.extend({
      q: schemas.search,
      status: schemas.anyOr(z.enum(['Pending', 'Paid', 'Failed', 'Mismatch'])),
    }).parse(req.query);
    const match = { contains: q, mode: 'insensitive' };
    res.json(await paginate(prisma.payment, {
      page,
      where: { ...(status && { status }), ...(q && { OR: [{ trackingNumber: match }, { mpesaReceipt: match }, { phoneNumber: match }] }) },
      omit: { initiatedBy: true },
    }));
  });
  return router;
}

export function auditRouter({ prisma, requireRole }) {
  const router = Router();
  router.get('/', requireRole('admin'), async (req, res) => {
    const { entityType, entityId, ...page } = pageQuery.extend({
      entityType: schemas.anyOr(z.enum(['shipment', 'driver', 'vehicle', 'route', 'user', 'payment'])),
      entityId: z.string().max(200).optional(),
    }).parse(req.query);
    res.json(await paginate(prisma.auditLog, { page, where: { ...(entityType && { entityType }), ...(entityId && { entityId }) } }));
  });
  return router;
}
