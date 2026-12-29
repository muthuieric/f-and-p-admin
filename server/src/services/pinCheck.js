import { distanceMeters } from '../lib/geo.js';
import { logger } from '../lib/logger.js';

// Areas are large and maps are imprecise, so only a clear difference counts
const FAR_M = 5000;
const TOO_WIDE = /^(kenya|nairobi( (city|county))?)$/i;
export const OK = Object.freeze({ issue: null, km: null });

/**
 * The price depends on the pin, but the rider goes to the typed address. This
 * finds bookings where the two are far apart.
 */
export function createPinCheck(geocoder) {
  /** Metres to the closest place with that name, or null if the map knows none. */
  async function distanceTo(text, point) {
    const typed = String(text ?? '').trim().slice(0, 200);
    const area = typed.split(',').map((s) => s.trim()).filter((s) => s.length >= 3 && !TOO_WIDE.test(s)).at(-1);
    // "Shop 4, Blue House, Karen" is on no map, but Karen is
    for (const query of new Set([typed, area])) {
      if (!query || query.length < 3) continue;
      const places = await geocoder.search(query);
      if (places.length) return Math.min(...places.map((p) => distanceMeters(p, point)));
    }
    return null;
  }

  return async function check({ pickupAddress, pickupLat, pickupLng, destination, destLat, destLng }) {
    let result = OK;
    try {
      for (const [issue, text, lat, lng] of [['pickup', pickupAddress, pickupLat, pickupLng], ['delivery', destination, destLat, destLng]]) {
        if (!text || lat == null || lng == null) continue;
        const away = await distanceTo(text, { lat, lng });
        if (away == null) result = { issue: 'unknown', km: null };
        else if (away > FAR_M) return { issue, km: Math.round(away / 1000) };
      }
    } catch (error) {
      // A map problem must not stop bookings
      logger.warn('pin check failed', { reason: error.message });
      return { issue: 'unknown', km: null };
    }
    return result;
  };
}
export const isFar = (check) => check.issue === 'pickup' || check.issue === 'delivery';
