import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { Quota } from '../lib/quota.js';
import { ApiError } from '../lib/errors.js';

const limiter = (options) =>
  rateLimit({
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new ApiError(429, 'RATE_LIMITED', 'Too many requests. Please wait a moment and try again.')),
    ...options,
  });

const byActor = (req) => req.actor?.userId ?? ipKeyGenerator(req.ip);

/** Map providers charge per lookup, so one free account must not be able to run up the bill. */
function dailyMaps(limit) {
  const quota = new Quota({ limit, windowMs: 86_400_000 });
  // A road distance, and a search for each typed address
  const cost = (b) => (b?.pickupLat != null && b?.destLat != null ? 1 + Boolean(b.pickupAddress) + Boolean(b.destination) : 0);
  return (req, _res, next) => {
    const n = Array.isArray(req.body?.shipments) ? req.body.shipments.slice(0, 50).reduce((sum, b) => sum + cost(b), 0) : req.method === 'GET' ? 1 : cost(req.body);
    if (!n || req.actor.role === 'admin' || quota.take(req.actor.userId, n)) return next();
    next(new ApiError(429, 'RATE_LIMITED', 'You have looked up a lot of addresses today. Try again tomorrow, or contact us.'));
  };
}

/** Fresh limiters per app instance, so tests don't affect each other. */
export const createLimiters = (config) => ({
  maps: dailyMaps(config.MAP_LOOKUPS_PER_DAY),
  // Generous: a whole dispatch office can share one IP address
  global: limiter({ windowMs: 60_000, limit: 600, skip: (req) => req.path === '/api/mpesa/callback' }),
  tracking: limiter({ windowMs: 60_000, limit: 60 }),
  geocoding: limiter({ windowMs: 60_000, limit: 90, keyGenerator: byActor }),
  // Before the key is checked, so keys can't be guessed quickly
  apiKey: limiter({ windowMs: 60_000, limit: 300 }),
  api: limiter({ windowMs: 60_000, limit: 120, keyGenerator: byActor }),
  payments: limiter({ windowMs: 60_000, limit: 10, keyGenerator: byActor }),
  // Per rider and shipment: a 6-digit code must not be guessable, and other
  // riders must not be able to use up the attempts
  otp: limiter({ windowMs: 15 * 60_000, limit: 5, skipSuccessfulRequests: true, keyGenerator: (req) => `${req.actor.userId}:${req.params.id}` }),
});
