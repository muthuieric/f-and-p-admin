import { Router } from 'express';
import { z } from 'zod';
import { badRequest } from '../lib/errors.js';
import { pageQuery, paginate } from '../lib/pagination.js';
import * as schemas from '../schemas.js';
import { audit } from '../services/audit.js';

const listQuery = pageQuery.extend({
  q: schemas.search,
  status: schemas.anyOr(z.enum(['Operational', 'Maintenance', 'Decommissioned'])),
});
const withDriver = { driver: { select: { id: true, name: true } } };

export function vehiclesRouter({ prisma, requireRole, idempotent, cache }) {
  const router = Router();
  router.use(requireRole('admin'));

  // A driver has one vehicle: assigning a new one releases the old one
  async function save(req, action, driverId, write) {
    const vehicle = await prisma.$transaction(async (tx) => {
      if (driverId) {
        if (!(await tx.driver.findUnique({ where: { id: driverId }, select: { id: true } }))) {
          throw badRequest('DRIVER_NOT_FOUND', 'That driver no longer exists. Refresh and choose another.');
        }
        await tx.vehicle.updateMany({ where: { driverId, NOT: { id: req.params.id ?? '' } }, data: { driverId: null } });
      }
      const row = await write(tx);
      await audit(tx, req, action, 'vehicle', row.id, { driverId: row.driverId });
      return row;
    });
    cache.invalidate('dashboard:');
    return vehicle;
  }

  router.get('/', async (req, res) => {
    const { q, status, ...page } = listQuery.parse(req.query);
    const match = { contains: q, mode: 'insensitive' };
    res.json(await paginate(prisma.vehicle, {
      page,
      where: { ...(q && { OR: [{ licensePlate: match }, { type: match }, { driver: { name: match } }] }), ...(status && { status }) },
      include: withDriver,
    }));
  });

  router.post('/', idempotent, async (req, res) => {
    const data = schemas.createVehicle.parse(req.body);
    res.status(201).json(await save(req, 'vehicle.created', data.driverId, (tx) => tx.vehicle.create({ data, include: withDriver })));
  });

  router.put('/:id', async (req, res) => {
    const data = schemas.updateVehicle.parse(req.body);
    res.json(await save(req, 'vehicle.updated', data.driverId, (tx) => tx.vehicle.update({ where: { id: req.params.id }, data, include: withDriver })));
  });

  router.delete('/:id', async (req, res) => {
    await prisma.vehicle.delete({ where: { id: req.params.id } });
    await audit(prisma, req, 'vehicle.deleted', 'vehicle', req.params.id);
    cache.invalidate('dashboard:');
    res.status(204).end();
  });

  return router;
}
