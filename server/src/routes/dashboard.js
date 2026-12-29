import { Router } from 'express';
import { z } from 'zod';
import * as schemas from '../schemas.js';
import { rangeStart } from './shipments.js';

const DAILY_DAYS = 14;

/** Shipments booked and delivered per Nairobi day, oldest first, with quiet days as zeros. */
async function dailyCounts(prisma) {
  const since = new Date(rangeStart('today').getTime() - (DAILY_DAYS - 1) * 86_400_000);
  const nairobiDay = (d) => new Date(d.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);
  // Prisma stores UTC in columns without a time zone
  const [booked, delivered] = await Promise.all([
    prisma.$queryRaw`SELECT to_char("createdAt" + interval '3 hours', 'YYYY-MM-DD') AS day, count(*)::int AS n FROM "Shipment" WHERE "createdAt" >= ${since}::timestamptz AT TIME ZONE 'UTC' GROUP BY 1`,
    prisma.$queryRaw`SELECT to_char("deliveredAt" + interval '3 hours', 'YYYY-MM-DD') AS day, count(*)::int AS n FROM "Shipment" WHERE "deliveredAt" >= ${since}::timestamptz AT TIME ZONE 'UTC' GROUP BY 1`,
  ]);
  const on = (rows, day) => rows.find((r) => r.day === day)?.n ?? 0;
  return Array.from({ length: DAILY_DAYS }, (_, i) => {
    const date = nairobiDay(new Date(since.getTime() + i * 86_400_000));
    return { date, booked: on(booked, date), delivered: on(delivered, date) };
  });
}

export function dashboardRouter({ prisma, requireRole, cache }) {
  const router = Router();

  router.get('/stats', requireRole('admin'), async (req, res) => {
    const { range } = z.object({ range: schemas.anyOr(z.enum(['today', 'week', 'month', 'year'])) }).parse(req.query);
    const stats = await cache.wrap(`dashboard:${range ?? 'all'}`, 15_000, async () => {
      const since = rangeStart(range);
      const [byStatus, drivers, vehicles, unassignedCount, recentShipments, daily] = await Promise.all([
        prisma.shipment.groupBy({ by: ['status'], _count: true, where: since ? { createdAt: { gte: since } } : {} }),
        prisma.driver.groupBy({ by: ['status'], _count: true }),
        prisma.vehicle.groupBy({ by: ['status'], _count: true }),
        prisma.shipment.count({ where: { driverId: null, status: 'Pending' } }),
        prisma.shipment.findMany({
          orderBy: { updatedAt: 'desc' },
          take: 8,
          select: { id: true, trackingNumber: true, destination: true, updatedAt: true, status: true },
        }),
        dailyCounts(prisma),
      ]);
      const count = (rows, status) => rows.find((r) => r.status === status)?._count ?? 0;
      const total = (rows) => rows.reduce((sum, r) => sum + r._count, 0);
      return {
        totalShipments: total(byStatus),
        byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r._count])),
        daily,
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
