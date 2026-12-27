import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { ApiError, conflict, notFound } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

function normalize(err) {
  if (err instanceof ApiError) return err;
  if (err instanceof ZodError) {
    const errors = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    const first = errors[0];
    const detail = first?.field ? `${first.field}: ${first.message}` : first?.message ?? 'Some fields are invalid.';
    return new ApiError(400, 'VALIDATION_FAILED', detail, { errors });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return conflict('ALREADY_EXISTS', 'A record with these details already exists.');
    if (err.code === 'P2025') return notFound('Record');
    if (err.code === 'P2003') return conflict('RELATED_RECORD', 'A linked record is missing or still in use.');
  }
  if (err?.type === 'entity.too.large') return new ApiError(413, 'PAYLOAD_TOO_LARGE', 'That upload is too large.');
  if (err?.type === 'entity.parse.failed') return new ApiError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  return null;
}

export const notFoundHandler = (_req, _res, next) => next(notFound('Endpoint'));

// Express identifies error handlers by their four parameters
export function errorHandler(err, req, res, next) {
  const known = normalize(err);
  if (!known || known.status >= 500) {
    logger.error('request failed', { correlationId: req.correlationId, method: req.method, error: err });
  }
  if (res.headersSent) return next(err);
  sendProblem(res, known ?? new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong on our side. Please try again.'), req.correlationId);
}

/** RFC 9457 problem details, plus `error` for clients built before this format. */
export function sendProblem(res, { status, code, message, extra = {} }, correlationId) {
  res
    .status(status)
    .set('Cache-Control', 'no-store')
    .type('application/problem+json')
    .send(JSON.stringify({ type: 'about:blank', title: code, status, detail: message, code, correlationId, error: message, ...extra }));
}
