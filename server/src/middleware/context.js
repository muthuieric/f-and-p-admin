import { randomUUID } from 'node:crypto';
import { logger } from '../lib/logger.js';

/** Gives every request a correlation id and writes one log line when it finishes. */
export function requestContext(req, res, next) {
  const incoming = req.get('x-correlation-id');
  req.correlationId = /^[\w-]{8,64}$/.test(incoming ?? '') ? incoming : randomUUID();
  res.set('X-Correlation-Id', req.correlationId);

  const started = process.hrtime.bigint();
  const path = req.originalUrl.split('?')[0]; // query strings can hold secrets and searched names
  res.on('finish', () => {
    logger.info('request', {
      correlationId: req.correlationId,
      method: req.method,
      path,
      status: res.statusCode,
      ms: Math.round(Number(process.hrtime.bigint() - started) / 1e6),
    });
  });
  next();
}

/** Reads must revalidate (Express adds the ETag); nothing else may be stored. */
export function cacheHeaders(req, res, next) {
  res.set('Cache-Control', req.method === 'GET' ? 'private, no-cache' : 'no-store');
  res.vary('Authorization');
  next();
}

export const publicCache = (maxAge, swr) => (_req, res, next) => {
  res.set('Cache-Control', `public, max-age=${maxAge}, stale-while-revalidate=${swr}`);
  next();
};
