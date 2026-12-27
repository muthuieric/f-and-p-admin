import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * The delivery code is derived from the shipment id, so it is never stored. The
 * customer sees it in the portal and passes it to the receiver, who gives it to
 * the rider. It must never be included in a response to a driver.
 */
export function deliveryCode(secret, shipmentId) {
  if (!secret) return null;
  const digest = createHmac('sha256', secret).update(`delivery:${shipmentId}`).digest();
  return String(digest.readUInt32BE(0) % 1_000_000).padStart(6, '0');
}

export function codeMatches(secret, shipmentId, input) {
  const expected = deliveryCode(secret, shipmentId);
  const given = String(input ?? '');
  return Boolean(expected) && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}
