import { Router } from 'express';
import { z } from 'zod';
import { badRequest } from '../lib/errors.js';
import { pricingRules } from '../services/pricing.js';
import { riderPayRules } from '../services/riderPay.js';
import { buildReport, period, shipmentsCsv } from '../services/reports.js';

const range = z.object({ from: z.iso.date(), to: z.iso.date() })
  .refine((v) => v.from <= v.to, { path: ['to'], message: 'The end must not be before the start' })
  .refine((v) => Date.parse(v.to) - Date.parse(v.from) <= 366 * 86_400_000, { path: ['to'], message: 'Choose a year or less' });

export function reportsRouter({ prisma, config, requireRole }) {
  const router = Router();
  router.use(requireRole('admin'));

  router.get('/', async (req, res) => {
    const { from, to } = range.parse(req.query);
    res.json(await buildReport(prisma, period(from, to), config.LATE_AFTER_HOURS));
  });
  router.get('/shipments.csv', async (req, res) => {
    const { from, to } = range.parse(req.query);
    const csv = await shipmentsCsv(prisma, period(from, to));
    if (!csv) throw badRequest('TOO_MANY_ROWS', 'That is more than 20,000 shipments. Choose a shorter period.');
    res.set('Content-Disposition', `attachment; filename="shipments-${from}-to-${to}.csv"`).type('text/csv').send(csv);
  });
  return router;
}

export function settingsRouter({ requireRole, pricing, riderPay }) {
  const router = Router();
  router.use(requireRole('admin'));
  router.get('/pricing', async (_req, res) => res.json(await pricing.rules()));
  router.get('/rider-pay', async (_req, res) => res.json(await riderPay.rules()));
  router.put('/rider-pay', async (req, res) => res.json(await riderPay.save(req, riderPayRules.parse(req.body))));
  router.put('/pricing', async (req, res) => res.json(await pricing.save(req, pricingRules.parse(req.body))));
  return router;
}
