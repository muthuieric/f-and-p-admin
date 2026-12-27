import { Router } from 'express';
import { z } from 'zod';
import { locationPoint } from '../realtime.js';

export function locationsRouter({ prisma, requireRole, drivers, locations }) {
  const router = Router();
  const rider = requireRole('driver');

  router.post('/', rider, async (req, res) => {
    res.status(201).json(await locations.record(req, await drivers.current(req.actor), [locationPoint.parse(req.body)]));
  });

  // Fixes queued on the phone while it had no signal
  router.post('/batch', rider, async (req, res) => {
    const { points } = z.object({ points: z.array(locationPoint.required({ recordedAt: true })).min(1).max(100) }).parse(req.body);
    res.status(201).json(await locations.record(req, await drivers.current(req.actor), points));
  });

  // Last known position of every rider, plus their open drop-offs
  router.get('/latest', requireRole('admin'), async (_req, res) => {
    const [riders, stops] = await Promise.all([
      prisma.driver.findMany({
        where: { lastLocationAt: { not: null }, status: { not: 'Inactive' } },
        orderBy: { lastLocationAt: 'desc' },
        take: 500,
        select: { id: true, name: true, status: true, lastLat: true, lastLng: true, lastHeading: true, lastLocationAt: true },
      }),
      prisma.shipment.findMany({
        where: { status: { in: ['Pending', 'Collected', 'Warehouse', 'In Transit'] }, destLat: { not: null }, destLng: { not: null } },
        orderBy: { createdAt: 'desc' },
        take: 1000,
        select: { id: true, trackingNumber: true, status: true, destination: true, destLat: true, destLng: true, driverId: true, arrivedAt: true },
      }),
    ]);
    res.json({
      riders: riders.map((r) => ({ id: r.id, name: r.name, status: r.status, lat: r.lastLat, lng: r.lastLng, heading: r.lastHeading, recordedAt: r.lastLocationAt })),
      stops: stops.map(({ destLat, destLng, ...s }) => ({ ...s, lat: destLat, lng: destLng })),
    });
  });

  return router;
}
