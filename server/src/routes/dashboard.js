import { Router } from 'express';
import { z } from 'zod';
import * as schemas from '../schemas.js';
import { rangeStart } from './shipments.js';

export function dashboardRouter({ prisma, requireRole, cache }) {
  const router = Router();

  router.get('/stats', requireRole('admin'), async (req, res) => {
    const { range } = z.object({ range: schemas.anyOr(z.enum(['today', 'week', 'month', 'year'])) }).parse(req.query);
    const stats = await cache.wrap(`dashboard:${range ?? 'all'}`, 15_000, async () => {
      const since = rangeStart(range);
      const [byStatus, drivers, vehicles, unassignedCount, recentShipments] = await Promise.all([
        prisma.shipment.groupBy({ by: ['status'], _count: true, where: since ? { createdAt: { gte: since } } : {} }),
        prisma.driver.groupBy({ by: ['status'], _count: true }),
        prisma.vehicle.groupBy({ by: ['status'], _count: true }),
        prisma.shipment.count({ where: { driverId: null, status: 'Pending' } }),
        prisma.shipment.findMany({
          orderBy: { updatedAt: 'desc' },
          take: 8,
          select: { id: true, trackingNumber: true, destination: true, updatedAt: true, status: true },
        }),
      ]);
      const count = (rows, status) => rows.find((r) => r.status === status)?._count ?? 0;
      const total = (rows) => rows.reduce((sum, r) => sum + r._count, 0);
      return {
        totalShipments: total(byStatus),
        pendingCount: count(byStatus, 'Pending'),
        inTransitCount: count(byStatus, 'In Transit'),
        deliveredCount: count(byStatus, 'Delivered'),
        failedCount: count(byStatus, 'Failed'),
        unassignedCount,
        activeDrivers: count(drivers, 'Active'),
        totalDrivers: total(drivers),
        operationalVehicles: count(vehicles, 'Operational'),
        totalVehicles: total(vehicles),
        recentShipments,
      };
    });
    res.json(stats);
  });

  return router;
}
