import { Router } from 'express';
import { z } from 'zod';
import { badRequest } from '../lib/errors.js';
import { inServiceArea } from '../services/geocoding.js';

const point = z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) });
const pair = z.string().transform((v) => { const [lat, lng] = v.split(','); return { lat, lng }; }).pipe(point);

/** Proxies map providers, so keys stay on the server and results are cached. */
export function geoRouter({ requireRole, limiters, geocoder }) {
  const router = Router();
  router.use(requireRole(), limiters.geocoding, limiters.maps);

  router.get('/search', async (req, res) => {
    const { q } = z.object({ q: z.string().trim().min(3).max(200) }).parse(req.query);
    res.set('Cache-Control', 'private, max-age=3600').json(await geocoder.search(q));
  });
  router.get('/reverse', async (req, res) => {
    const at = point.parse(req.query);
    if (!inServiceArea(at)) throw badRequest('OUTSIDE_SERVICE_AREA', 'That point is outside our service area.');
    res.set('Cache-Control', 'private, max-age=3600').json(await geocoder.reverse(at));
  });
  router.get('/route', async (req, res) => {
    const { from, to } = z.object({ from: pair, to: pair }).parse(req.query);
    res.json(await geocoder.route(from, to));
  });
  return router;
}
