import { createHmac, timingSafeEqual } from 'node:crypto';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { distanceMeters } from '../lib/geo.js';
import { audit } from './audit.js';
import { inServiceArea } from './geocoding.js';

const MAX_RETRIES = 3;
const RETRY_DAYS = 7;
const RATE_DAYS = 30;
const MAX_MOVE_M = 5000;
const DAY = 86_400_000;
const BEFORE_DELIVERY = ['Pending', 'Collected', 'Warehouse', 'In Transit'];

/** Proves that somebody was texted the link. The tracking number alone is not proof. */
export function receiverKey(secret, shipmentId) {
  return secret ? createHmac('sha256', secret).update(`receiver:${shipmentId}`).digest('base64url').slice(0, 16) : null;
}
export function keyMatches(secret, shipmentId, given) {
  const expected = receiverKey(secret, shipmentId);
  const text = String(given ?? '');
  return Boolean(expected) && text.length === expected.length && timingSafeEqual(Buffer.from(text), Buffer.from(expected));
}

export const canRetry = (s) =>
  s.status === 'Failed' && !s.returnedBy && s.retries < MAX_RETRIES && Date.now() - s.updatedAt.getTime() < RETRY_DAYS * DAY;
const canPin = (s) => BEFORE_DELIVERY.includes(s.status);
const canRate = (s) => s.status === 'Delivered' && s.rating == null && Date.now() - (s.deliveredAt ?? s.updatedAt).getTime() < RATE_DAYS * DAY;

export function createReceiverService({ prisma, config, shipments, cache, realtime, alerts, pricing }) {
  async function open(trackingNumber, key) {
    const s = await prisma.shipment.findUnique({ where: { trackingNumber }, include: { returnedBy: { select: { id: true } } } });
    // The same answer for a wrong number and a wrong key, so neither can be guessed
    if (!s || !keyMatches(config.DELIVERY_OTP_SECRET, s.id, key)) throw notFound('This delivery link');
    return s;
  }
  const ctxOf = (req) => ({ correlationId: req.correlationId, actor: { userId: null, role: 'receiver' } });
  const view = (s) => ({
    canPin: canPin(s), pin: s.destLat == null ? null : { lat: s.destLat, lng: s.destLng }, pinnedByReceiver: s.pinnedByReceiver,
    canRetry: canRetry(s), canRate: canRate(s), rating: s.rating,
    toPay: s.goodsAmount && s.goodsStatus !== 'Paid' && canPin(s) ? s.goodsAmount : null,
  });

  return {
    view: async (trackingNumber, key) => view(await open(trackingNumber, key)),

    async pin(req, trackingNumber, { key, lat, lng }) {
      const s = await open(trackingNumber, key);
      if (!canPin(s)) throw conflict('TOO_LATE', 'This delivery is already finished.');
      const at = { lat, lng };
      if (!inServiceArea(at)) throw badRequest('OUTSIDE_SERVICE_AREA', 'That point is outside our service area.');
      // A link that was passed on must not be able to send the package across town
      // Always measured from the first point, or many small moves would add up
      const anchor = s.anchorLat != null ? { lat: s.anchorLat, lng: s.anchorLng } : s.destLat != null ? { lat: s.destLat, lng: s.destLng } : at;
      if (distanceMeters(at, anchor) > MAX_MOVE_M) {
        throw conflict('TOO_FAR', 'That is more than 5 km from the delivery address. Ask the sender to change the address.');
      }
      // Without an earlier point to measure from, this pin could be anywhere too
      const quote = s.amountDue == null ? await pricing.customerQuote({ ...s, destLat: lat, destLng: lng }) : null;
      const updated = await prisma.$transaction(async (tx) => {
        const { count } = await tx.shipment.updateMany({
          where: { id: s.id, status: s.status },
          data: { destLat: lat, destLng: lng, pinnedByReceiver: true, anchorLat: anchor.lat, anchorLng: anchor.lng, arrivedAt: null, ...(quote && { amountDue: quote.amount, pinIssue: quote.pin.issue, pinIssueKm: quote.pin.km }) },
        });
        if (!count) throw conflict('STATUS_CHANGED', 'This delivery was just updated. Try again.');
        await audit(tx, ctxOf(req), 'shipment.pinned', 'shipment', s.id);
        return tx.shipment.findUnique({ where: { id: s.id } });
      });
      cache.invalidate(`track:${trackingNumber}`);
      realtime.shipmentUpdated(updated);
      alerts.pinned(updated);
      return view(updated);
    },

    async retry(req, trackingNumber, { key, when }) {
      const s = await open(trackingNumber, key);
      if (!canRetry(s)) throw conflict('CANNOT_RETRY', 'This delivery can no longer be repeated here. Contact the sender.');
      return view(await shipments.retry(ctxOf(req), s, when));
    },

    async rate(req, trackingNumber, { key, stars, comment }) {
      const s = await open(trackingNumber, key);
      if (!canRate(s)) throw conflict('CANNOT_RATE', s.rating == null ? "This delivery can't be rated now." : 'You have already rated this delivery.');
      const { count } = await prisma.shipment.updateMany({ where: { id: s.id, rating: null }, data: { rating: stars, ratingComment: comment ?? null, ratedAt: new Date() } });
      if (count) await audit(prisma, ctxOf(req), 'shipment.rated', 'shipment', s.id, { stars });
      return view({ ...s, rating: stars });
    },
  };
}
