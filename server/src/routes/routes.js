import { Router } from 'express';
import { pageQuery, paginate } from '../lib/pagination.js';
import { routeBody } from '../schemas.js';
import { audit } from '../services/audit.js';

/** Named delivery zones, e.g. "Jogoo Road: all through to Ruai". */
export function routesRouter({ prisma, requireRole, idempotent }) {
  const router = Router();
  router.use(requireRole('admin'));

  router.get('/', async (req, res) => {
    res.json(await paginate(prisma.route, { page: pageQuery.parse(req.query) }));
  });
  router.post('/', idempotent, async (req, res) => {
    const route = await prisma.route.create({ data: routeBody.parse(req.body) });
    await audit(prisma, req, 'route.created', 'route', route.id);
    res.status(201).json(route);
  });
  router.put('/:id', async (req, res) => {
    const route = await prisma.route.update({ where: { id: req.params.id }, data: routeBody.parse(req.body) });
    await audit(prisma, req, 'route.updated', 'route', route.id);
    res.json(route);
  });
  router.delete('/:id', async (req, res) => {
    await prisma.route.delete({ where: { id: req.params.id } });
    await audit(prisma, req, 'route.deleted', 'route', req.params.id);
    res.status(204).end();
  });
  return router;
}
