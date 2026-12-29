import { createHash, randomBytes } from 'node:crypto';
import { conflict, unauthorized } from '../lib/errors.js';
import { audit } from './audit.js';

const MAX_KEYS = 5;
const PREFIX = 'fpk_';
const hash = (key) => createHash('sha256').update(key).digest('hex');
export const PUBLIC_FIELDS = { id: true, name: true, hint: true, lastUsedAt: true, createdAt: true };

export function createApiKeyService({ prisma }) {
  return {
    list: (customerId) => prisma.apiKey.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' }, select: PUBLIC_FIELDS }),

    /** The key itself is returned here once, and can't be read again. */
    async create(ctx, customerId, name) {
      if ((await prisma.apiKey.count({ where: { customerId } })) >= MAX_KEYS) throw conflict('TOO_MANY_KEYS', `You can have ${MAX_KEYS} keys. Delete one you no longer use.`);
      const key = PREFIX + randomBytes(24).toString('base64url');
      const row = await prisma.apiKey.create({ data: { customerId, name, hash: hash(key), hint: key.slice(-4) }, select: PUBLIC_FIELDS });
      await audit(prisma, ctx, 'api_key.created', 'api_key', row.id);
      return { ...row, key };
    },
    async remove(ctx, customerId, id) {
      const { count } = await prisma.apiKey.deleteMany({ where: { id, customerId } });
      if (count) await audit(prisma, ctx, 'api_key.deleted', 'api_key', id);
    },

    /** Express middleware: signs the request in as the shop that owns the key. */
    async authenticate(req, _res, next) {
      const key = /^Bearer (fpk_[\w-]{32})$/.exec(req.get('authorization') ?? '')?.[1];
      const row = key && (await prisma.apiKey.findUnique({ where: { hash: hash(key) }, include: { customer: true } }));
      if (!row) throw unauthorized();
      req.customer = row.customer;
      req.actor = { userId: row.customer.clerkId, role: 'customer' };
      if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) {
        await prisma.apiKey.updateMany({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
      }
      next();
    },
  };
}
