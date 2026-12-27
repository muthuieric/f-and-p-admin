import { bearing, distanceMeters } from '../lib/geo.js';
import { audit } from './audit.js';

const MIN_DISTANCE_M = 25;
const MIN_INTERVAL_MS = 30_000;
const MAX_AGE_MS = 24 * 3_600_000;
const MAX_CLOCK_SKEW_MS = 60_000;

/** Keeps a fix only if the rider moved far enough, or enough time has passed. */
export function thin(points, last) {
  const kept = [];
  let prev = last;
  for (const p of points) {
    if (!prev || distanceMeters(prev, p) >= MIN_DISTANCE_M || p.recordedAt - prev.recordedAt >= MIN_INTERVAL_MS) {
      kept.push(p);
      prev = p;
    }
  }
  return kept;
}

export function createLocationService({ prisma, config, realtime }) {
  /** Stores one live fix or a batch queued while the phone was offline. */
  async function record(ctx, driver, rawPoints) {
    const now = Date.now();
    const last = driver.lastLocationAt
      ? { lat: driver.lastLat, lng: driver.lastLng, recordedAt: driver.lastLocationAt }
      : null;

    const points = rawPoints
      .map((p) => ({ lat: p.latitude, lng: p.longitude, heading: p.heading ?? null, speed: p.speed ?? null, accuracy: p.accuracy ?? null, recordedAt: p.recordedAt ?? new Date(now) }))
      .filter((p) => p.recordedAt.getTime() <= now + MAX_CLOCK_SKEW_MS && now - p.recordedAt.getTime() < MAX_AGE_MS)
      .filter((p) => !last || p.recordedAt > last.recordedAt)
      .sort((a, b) => a.recordedAt - b.recordedAt);
    if (!points.length) return { stored: 0 };

    const kept = thin(points, last);
    const latest = points.at(-1);
    const previous = points.at(-2) ?? last;
    if (latest.heading == null && previous && distanceMeters(previous, latest) >= 10) latest.heading = bearing(previous, latest);

    if (kept.length) {
      const newest = kept.at(-1);
      await prisma.$transaction([
        prisma.location.createMany({
          data: kept.map((p) => ({ driverId: driver.id, latitude: p.lat, longitude: p.lng, heading: p.heading, speed: p.speed, accuracy: p.accuracy, recordedAt: p.recordedAt })),
        }),
        // The time filter stops an older batch from overwriting a newer position
        prisma.driver.updateMany({
          where: { id: driver.id, OR: [{ lastLocationAt: null }, { lastLocationAt: { lt: newest.recordedAt } }] },
          data: { lastLat: newest.lat, lastLng: newest.lng, lastHeading: newest.heading, lastLocationAt: newest.recordedAt },
        }),
      ]);
    }

    const active = await prisma.shipment.findMany({
      where: { driverId: driver.id, status: 'In Transit' },
      select: { id: true, trackingNumber: true, destLat: true, destLng: true, arrivedAt: true, status: true, driverId: true, updatedAt: true },
    });
    realtime.driverMoved(
      driver,
      { latitude: latest.lat, longitude: latest.lng, heading: latest.heading, recordedAt: latest.recordedAt },
      active.map((s) => s.trackingNumber),
    );

    for (const s of active) {
      if (s.arrivedAt || s.destLat == null || s.destLng == null) continue;
      if (distanceMeters(latest, { lat: s.destLat, lng: s.destLng }) > config.GEOFENCE_RADIUS_M) continue;
      const { count } = await prisma.shipment.updateMany({ where: { id: s.id, arrivedAt: null }, data: { arrivedAt: latest.recordedAt } });
      if (count) {
        await audit(prisma, ctx, 'shipment.arrived', 'shipment', s.id);
        realtime.shipmentUpdated(s);
      }
    }
    return { stored: kept.length };
  }

  return { record };
}
