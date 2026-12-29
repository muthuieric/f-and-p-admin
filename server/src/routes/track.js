import { Router } from 'express';
import { notFound } from '../lib/errors.js';
import { keyMatches } from '../services/receiver.js';
import * as schemas from '../schemas.js';
import { TRACKING_NUMBER } from '../realtime.js';

/** Public: anyone with the number can call this, so no names, phones or pickup address. */
export function trackRouter({ prisma, config, cache, limiters, geocoder, receiver }) {
  const router = Router();

  // Only for the person who was texted the link, which carries a key
  const number = (req) => req.params.trackingNumber.trim().toUpperCase();
  router.get('/:trackingNumber/receiver', limiters.tracking, async (req, res) => {
    res.json(await receiver.view(number(req), req.query.key));
  });
  router.post('/:trackingNumber/pin', limiters.tracking, async (req, res) => {
    res.json(await receiver.pin(req, number(req), schemas.receiverPin.parse(req.body)));
  });
  router.post('/:trackingNumber/retry', limiters.tracking, async (req, res) => {
    res.json(await receiver.retry(req, number(req), schemas.receiverRetry.parse(req.body)));
  });
  router.post('/:trackingNumber/rating', limiters.tracking, async (req, res) => {
    res.json(await receiver.rate(req, number(req), schemas.receiverRating.parse(req.body)));
  });

  router.get('/:trackingNumber', limiters.tracking, async (req, res) => {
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
        id: s.id,
        trackingNumber: s.trackingNumber,
        status: s.status,
        destination: s.destination,
        packageType: s.packageType,
        failureReason: s.status === 'Failed' ? s.failureReason : null,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
        arrivedAt: s.arrivedAt,
        deliverFrom: s.deliverFrom,
        deliverTo: s.deliverTo,
        deliveredAt: s.deliveredAt,
        delivered: s.status === 'Delivered',
        destinationPoint: moving ? destinationPoint : null,
        rider,
        route: fresh && destinationPoint && !s.arrivedAt ? await geocoder.route(rider, destinationPoint) : null,
      };
    });
    const { id, ...full } = result;
    if (keyMatches(config.DELIVERY_OTP_SECRET, id, req.query.key)) return res.set('Cache-Control', 'private, no-store').json(full);
    // Tracking numbers are printed on the package. The exact point, and the road
    // that ends there, would show anybody where the receiver lives.
    res.set('Cache-Control', 'public, max-age=5, stale-while-revalidate=30')
      .json({ ...full, destinationPoint: null, route: full.route && { ...full.route, path: [] } });
  });

  return router;
}
