import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { conflict, notFound } from '../lib/errors.js';
import { pageQuery, paginate } from '../lib/pagination.js';
import * as schemas from '../schemas.js';
import { audit } from '../services/audit.js';
import { forRiderEyes, RIDER_FIELDS } from '../services/shipments.js';

const ACTIVE = ['Pending', 'Collected', 'Warehouse', 'In Transit'];
const contains = (fields, q) => (q ? { OR: fields.map((f) => ({ [f]: { contains: q, mode: 'insensitive' } })) } : {});

export function driversRouter({ prisma, requireRole, idempotent, limiters, drivers, shipments, payments, alerts, riderPay, cache }) {
  const router = Router();
  const admin = requireRole('admin');
  const rider = requireRole('driver');
  const present = ({ Vehicle, clerkId, _count, ...d }) => ({ ...d, vehicle: Vehicle ?? null, linked: !clerkId.startsWith('manual_'), ...(_count && { alertsOn: _count.pushTokens > 0 }) });

  // --- Rider ---
  // Kept for installed app builds, which expect a plain array
  router.get('/', rider, async (req, res) => {
    const driver = await drivers.current(req.actor);
    const tasks = await prisma.shipment.findMany({ where: { driverId: driver.id }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100, select: RIDER_FIELDS });
    res.set('X-Driver-ID', driver.id).json(tasks.map(forRiderEyes));
  });

  router.get('/tasks', rider, async (req, res) => {
    const { scope, q, ...page } = pageQuery.extend({ scope: z.enum(['active', 'done', 'all']).default('active'), q: schemas.search }).parse(req.query);
    const driver = await drivers.current(req.actor);
    const status = { active: { in: ACTIVE }, done: { in: ['Delivered', 'Failed'] } }[scope];
    const result = await paginate(prisma.shipment, {
      page,
      where: { driverId: driver.id, ...(status && { status }), ...contains(['trackingNumber', 'destination', 'receiverName'], q) },
      select: RIDER_FIELDS,
    });
    res.json({ ...result, data: result.data.map(forRiderEyes), driverId: driver.id });
  });

  router.post('/initiate-payment', rider, limiters.payments, idempotent, async (req, res) => {
    const { shipmentId, phoneNumber } = schemas.paymentRequest.parse(req.body);
    const shipment = await shipments.forRider(shipmentId, await drivers.current(req.actor));
    const result = await payments.requestPayment(req, shipment, phoneNumber, { collectGoods: true });
    res.json({ success: true, message: 'Prompt sent', ...result });
  });

  router.get('/earnings', rider, async (req, res) => {
    res.json(await riderPay.earnings((await drivers.current(req.actor)).id));
  });

  // Not idempotent(): both can be repeated without harm
  router.post('/push-token', rider, async (req, res) => {
    const { token } = schemas.pushToken.parse(req.body);
    await alerts.register((await drivers.current(req.actor)).id, token);
    res.status(204).end();
  });

  router.delete('/push-token', rider, async (req, res) => {
    const { token } = schemas.pushToken.parse(req.body);
    await alerts.unregister((await drivers.current(req.actor)).id, token);
    res.status(204).end();
  });

  // --- Dispatch ---
  router.get('/list-all', admin, async (req, res) => {
    const { q, status, ...page } = pageQuery.extend({ q: schemas.search, status: schemas.anyOr(z.enum(['Active', 'On Leave', 'Inactive'])) }).parse(req.query);
    const result = await paginate(prisma.driver, {
      page,
      where: { ...contains(['name', 'email', 'phone'], q), ...(status && { status }) },
      include: { Vehicle: { select: { id: true, licensePlate: true } }, _count: { select: { pushTokens: true } } },
    });
    res.json({ ...result, data: result.data.map(present) });
  });

  // Small list for the "assign driver" pickers
  router.get('/options', admin, async (_req, res) => {
    res.json(await prisma.driver.findMany({
      where: { status: { not: 'Inactive' } },
      orderBy: { name: 'asc' },
      take: 500,
      select: { id: true, name: true, status: true },
    }));
  });

  router.post('/', admin, idempotent, async (req, res) => {
    const data = schemas.createDriver.parse(req.body);
    const driver = await prisma.driver.create({ data: { ...data, clerkId: `manual_${randomUUID()}` } });
    await audit(prisma, req, 'driver.created', 'driver', driver.id);
    cache.invalidate('dashboard:');
    res.status(201).json(present(driver));
  });

  router.put('/:id', admin, async (req, res) => {
    const data = schemas.updateDriver.parse(req.body);
    const driver = await prisma.driver.update({ where: { id: req.params.id }, data });
    await audit(prisma, req, 'driver.updated', 'driver', driver.id, { fields: Object.keys(data) });
    cache.invalidate('dashboard:');
    res.json(present(driver));
  });

  router.delete('/:id', admin, async (req, res) => {
    const { id } = req.params;
    if (!(await prisma.driver.findUnique({ where: { id }, select: { id: true } }))) throw notFound('Driver');
    const active = await prisma.shipment.count({ where: { driverId: id, status: { in: ACTIVE } } });
    if (active) throw conflict('DRIVER_HAS_ACTIVE_JOBS', `Reassign this driver's ${active} active shipment(s) first, or mark the driver Inactive.`);
    await prisma.$transaction([
      prisma.location.deleteMany({ where: { driverId: id } }),
      prisma.driver.delete({ where: { id } }),
      audit(prisma, req, 'driver.deleted', 'driver', id),
    ]);
    cache.invalidate('dashboard:');
    res.status(204).end();
  });

  return router;
}
