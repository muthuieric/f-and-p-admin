import { ApiError, badRequest } from '../lib/errors.js';
import { distanceMeters } from '../lib/geo.js';
import { logger } from '../lib/logger.js';

export const OPEN = ['Pending', 'Collected', 'Warehouse', 'In Transit'];
const RECENT_MS = 30 * 60_000;
const KM_PER_OPEN_JOB = 2; // a busy rider counts as this much further away, per job

/** Best riders first: close to the pickup, with few open jobs, and seen recently. */
export function rankRiders(riders, pickup, now = Date.now()) {
  return riders
    .map(({ lastLat, lastLng, lastLocationAt, ...r }) => {
      const recent = lastLocationAt && now - lastLocationAt < RECENT_MS;
      const km = recent && pickup ? distanceMeters({ lat: lastLat, lng: lastLng }, pickup) / 1000 : null;
      return { ...r, recent: Boolean(recent), distanceKm: km == null ? null : Math.round(km * 10) / 10 };
    })
    .sort((a, b) =>
      Number(b.recent) - Number(a.recent)
      || ((a.distanceKm ?? 0) + a.openJobs * KM_PER_OPEN_JOB) - ((b.distanceKm ?? 0) + b.openJobs * KM_PER_OPEN_JOB)
      || a.name.localeCompare(b.name));
}

export function createDispatchService({ prisma, shipments }) {
  return {
    async suggest(shipment) {
      const riders = await prisma.driver.findMany({
        where: { status: 'Active' },
        take: 500,
        select: { id: true, name: true, lastLat: true, lastLng: true, lastLocationAt: true, _count: { select: { shipments: { where: { status: { in: OPEN }, id: { not: shipment.id } } } } } },
      });
      // Once collected, the package is with a rider or in the warehouse, so only workload counts
      const pickup = shipment.status === 'Pending' && shipment.pickupLat != null ? { lat: shipment.pickupLat, lng: shipment.pickupLng } : null;
      return rankRiders(riders.map(({ _count, ...r }) => ({ ...r, openJobs: _count.shipments })), pickup).slice(0, 5);
    },

    /** Gives several jobs to one rider. Each succeeds or fails by itself. */
    async assign(ctx, ids, driverId) {
      const driver = await prisma.driver.findUnique({ where: { id: driverId }, select: { status: true } });
      if (driver?.status !== 'Active') throw badRequest('DRIVER_NOT_ACTIVE', 'Choose an active driver.');
      const assigned = [];
      const skipped = [];
      for (const id of new Set(ids)) {
        const s = await prisma.shipment.findUnique({ where: { id }, select: { status: true, trackingNumber: true } });
        if (!s || !OPEN.includes(s.status)) {
          skipped.push({ id, trackingNumber: s?.trackingNumber ?? null, reason: s ? `Already ${s.status.toLowerCase()}` : 'Deleted' });
          continue;
        }
        try {
          await shipments.adminUpdate(ctx, id, { driverId });
          assigned.push(id);
        } catch (error) {
          if (!(error instanceof ApiError)) logger.error('bulk assign failed', { correlationId: ctx.correlationId, error });
          skipped.push({ id, trackingNumber: s.trackingNumber, reason: error instanceof ApiError ? error.message : 'Something went wrong' });
        }
      }
      return { assigned, skipped };
    },
  };
}
