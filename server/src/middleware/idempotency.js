import { createHash } from 'node:crypto';
import { badRequest, conflict, ApiError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

const IN_PROGRESS_TIMEOUT_MS = 60_000;
const RETENTION_MS = 24 * 60 * 60_000;

/**
 * If a mutation carries an Idempotency-Key, run it once and replay the stored
 * response for repeats. Must come after authentication: keys belong to a user.
 */
export const createIdempotency = (prisma) => async (req, res, next) => {
  const key = req.get('idempotency-key');
  if (!key) return next();
  if (!/^[\w-]{8,100}$/.test(key)) throw badRequest('INVALID_IDEMPOTENCY_KEY', 'Idempotency-Key must be 8-100 letters, digits, "-" or "_".');

  const scope = `${req.actor.userId}:${req.method}:${req.baseUrl}${req.path}`;
  const requestHash = createHash('sha256').update(JSON.stringify(req.body ?? null)).digest('hex');

  let record;
  try {
    record = await prisma.idempotencyKey.create({ data: { scope, key, requestHash } });
  } catch (error) {
    if (error.code !== 'P2002') throw error;
    const existing = await prisma.idempotencyKey.findUnique({ where: { scope_key: { scope, key } } });
    if (existing && existing.requestHash !== requestHash) {
      throw new ApiError(422, 'IDEMPOTENCY_KEY_REUSED', 'This Idempotency-Key was already used for a different request.');
    }
    if (existing?.statusCode) {
      return res.status(existing.statusCode).set('Idempotency-Replayed', 'true').json(existing.responseBody);
    }
    // Still running, unless the server died part-way: then exactly one retry takes over
    const { count } = existing
      ? await prisma.idempotencyKey.updateMany({
          where: { id: existing.id, statusCode: null, createdAt: { equals: existing.createdAt, lt: new Date(Date.now() - IN_PROGRESS_TIMEOUT_MS) } },
          data: { createdAt: new Date() },
        })
      : { count: 0 };
    if (!count) throw conflict('REQUEST_IN_PROGRESS', 'This request is already being processed.');
    record = existing;
  }

  const sendJson = res.json.bind(res);
  let stored = false;
  res.json = (body) => {
    if (res.statusCode >= 400) return sendJson(body);
    stored = true;
    prisma.idempotencyKey
      .update({ where: { id: record.id }, data: { statusCode: res.statusCode, responseBody: JSON.parse(JSON.stringify(body)) } })
      .catch((error) => logger.error('idempotency store failed', { correlationId: req.correlationId, error }))
      .finally(() => sendJson(body));
    return res;
  };
  // Failed requests release the key, so the client can safely retry
  res.on('close', () => {
    if (!stored) prisma.idempotencyKey.deleteMany({ where: { id: record.id, statusCode: null } }).catch(() => {});
  });
  next();
};

export const purgeIdempotencyKeys = (prisma) =>
  prisma.idempotencyKey.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - RETENTION_MS) } } });
