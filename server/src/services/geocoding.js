import { TtlCache } from '../lib/cache.js';
import { ApiError } from '../lib/errors.js';
import { distanceMeters } from '../lib/geo.js';
import { logger } from '../lib/logger.js';

// Results are biased to Nairobi and limited to Kenya
const NAIROBI = { lat: -1.286389, lng: 36.817223 };
const KENYA_BBOX = '33.9,-4.8,41.95,5.1';
const DAY = 86_400_000;

export const inServiceArea = ({ lat, lng }) => lng >= 33.9 && lng <= 41.95 && lat >= -4.8 && lat <= 5.1;

function photonPlace(feature) {
  const p = feature.properties;
  const [lng, lat] = feature.geometry.coordinates;
  const street = [p.housenumber, p.street].filter(Boolean).join(' ');
  const parts = [p.name, street, p.locality ?? p.district, p.city, p.county].filter(Boolean);
  return { label: [...new Set(parts)].join(', '), lat, lng };
}

/** Photon + OSRM by default; Mapbox when MAPBOX_TOKEN is set. Callers can't tell. */
export function createGeocoder(config, fetchImpl = fetch) {
  const cache = new TtlCache({ max: 2000 });

  async function getJson(url) {
    try {
      const res = await fetchImpl(url, {
        headers: { 'User-Agent': 'fp-courier-server/1.0' },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
      return await res.json();
    } catch (error) {
      logger.warn('map provider request failed', { host: new URL(url).host, reason: error.message });
      throw new ApiError(502, 'MAP_PROVIDER_UNAVAILABLE', 'Address lookup is unavailable. You can still type the address.');
    }
  }

  const mapboxPlaces = (query, params) =>
    getJson(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?${new URLSearchParams({ access_token: config.MAPBOX_TOKEN, country: 'ke', ...params })}`)
      .then((d) => d.features.map((f) => ({ label: f.place_name, lat: f.center[1], lng: f.center[0] })));

  const photon = (path, params) =>
    getJson(`${config.PHOTON_URL}${path}?${new URLSearchParams(params)}`).then((d) => d.features.map(photonPlace));

  return {
    search: (q) =>
      cache.wrap(`search:${q.toLowerCase()}`, DAY, () =>
        config.MAPBOX_TOKEN
          ? mapboxPlaces(q, { proximity: `${NAIROBI.lng},${NAIROBI.lat}`, limit: '6', autocomplete: 'true' })
          : photon('/api/', { q, lat: NAIROBI.lat, lon: NAIROBI.lng, bbox: KENYA_BBOX, limit: '6' })),

    reverse: ({ lat, lng }) =>
      cache.wrap(`reverse:${lat.toFixed(5)},${lng.toFixed(5)}`, DAY, async () =>
        (config.MAPBOX_TOKEN
          ? await mapboxPlaces(`${lng},${lat}`, { limit: '1' })
          : await photon('/reverse', { lat, lon: lng, limit: '1' }))[0] ?? null),

    /** Road route with ETA. Falls back to a straight-line estimate, marked as such. */
    async route(from, to) {
      const key = [from.lat, from.lng, to.lat, to.lng].map((n) => n.toFixed(3)).join(',');
      try {
        return await cache.wrap(`route:${key}`, 60_000, async () => {
          const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
          const url = config.MAPBOX_TOKEN
            ? `https://api.mapbox.com/directions/v5/mapbox/driving-traffic/${coords}?overview=full&geometries=geojson&access_token=${config.MAPBOX_TOKEN}`
            : `${config.OSRM_URL}/route/v1/driving/${coords}?overview=full&geometries=geojson`;
          const route = (await getJson(url)).routes?.[0];
          if (!route) throw new Error('no route');
          return {
            distanceM: Math.round(route.distance),
            durationS: Math.round(route.duration),
            path: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
            estimated: false,
          };
        });
      } catch {
        const straight = distanceMeters(from, to);
        return {
          distanceM: Math.round(straight * 1.4), // roads are longer than a straight line
          durationS: Math.round((straight * 1.4) / (22 / 3.6)), // about 22 km/h across Nairobi
          path: [[from.lat, from.lng], [to.lat, to.lng]],
          estimated: true,
        };
      }
    },
  };
}
