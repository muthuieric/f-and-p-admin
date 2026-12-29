import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { ApiError } from '../lib/errors.js';

const limiter = (options) =>
  rateLimit({
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new ApiError(429, 'RATE_LIMITED', 'Too many requests. Please wait a moment and try again.')),
    ...options,
  });

const byActor = (req) => req.actor?.userId ?? ipKeyGenerator(req.ip);

/** Fresh limiters per app instance, so tests don't affect each other. */
export const createLimiters = () => ({
  // Generous: a whole dispatch office can share one IP address
  global: limiter({ windowMs: 60_000, limit: 600, skip: (req) => req.path === '/api/mpesa/callback' }),
  tracking: limiter({ windowMs: 60_000, limit: 60 }),
  geocoding: limiter({ windowMs: 60_000, limit: 90, keyGenerator: byActor }),
  // Before the key is checked, so keys can't be guessed quickly
  apiKey: limiter({ windowMs: 60_000, limit: 300 }),
  api: limiter({ windowMs: 60_000, limit: 120, keyGenerator: byActor }),
  payments: limiter({ windowMs: 60_000, limit: 10, keyGenerator: byActor }),
  // Per shipment, not per rider: a 6-digit code must not be guessable
  otp: limiter({ windowMs: 15 * 60_000, limit: 5, skipSuccessfulRequests: true, keyGenerator: (req) => req.params.id }),
});
