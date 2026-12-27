import { Router } from 'express';
import { notFound } from '../lib/errors.js';
import { publicCache } from '../middleware/context.js';
import { TRACKING_NUMBER } from '../realtime.js';

/** Public: anyone with the number can call this, so no names, phones or pickup address. */
export function trackRouter({ prisma, cache, limiters, geocoder }) {
  const router = Router();

  router.get('/:trackingNumber', limiters.tracking, publicCache(5, 30), async (req, res) => {
    const trackingNumber = req.params.trackingNumber.trim().toUpperCase();
    if (!TRACKING_NUMBER.test(trackingNumber)) throw notFound('Shipment with this tracking number');

    const result = await cache.wrap(`track:${trackingNumber}`, 5000, async () => {
      const s = await prisma.shipment.findUnique({
        where: { trackingNumber },
        include: { driver: { select: { lastLat: true, lastLng: true, lastHeading: true, lastLocationAt: true } } },
      });
      if (!s) throw notFound('Shipment with this tracking number');

      const moving = s.status === 'In Transit';
      const destinationPoint = s.destLat != null && s.destLng != null ? { lat: s.destLat, lng: s.destLng } : null;
      const rider = moving && s.driver?.lastLocationAt
        ? { lat: s.driver.lastLat, lng: s.driver.lastLng, heading: s.driver.lastHeading, recordedAt: s.driver.lastLocationAt }
        : null;
      // An ETA from an old position would be wrong, so only use a recent one
      const fresh = rider && Date.now() - rider.recordedAt.getTime() < 10 * 60_000;
      return {
        trackingNumber: s.trackingNumber,
        status: s.status,
        destination: s.destination,
        packageType: s.packageType,
        failureReason: s.status === 'Failed' ? s.failureReason : null,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
        arrivedAt: s.arrivedAt,
        deliveredAt: s.deliveredAt,
        delivered: s.status === 'Delivered',
        destinationPoint: moving ? destinationPoint : null,
        rider,
        route: fresh && destinationPoint && !s.arrivedAt ? await geocoder.route(rider, destinationPoint) : null,
      };
    });
    res.json(result);
  });

  return router;
}
