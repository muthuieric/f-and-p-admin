import { z } from 'zod';
import { badRequest } from './errors.js';

export const MAX_PAGE_SIZE = 100;

export const pageQuery = z.object({
  limit: z.coerce.number().int().min(1).default(25).transform((n) => Math.min(n, MAX_PAGE_SIZE)),
  cursor: z.string().max(300).optional(),
  direction: z.enum(['next', 'prev']).default('next'),
});

export const encodeCursor = (row) =>
  Buffer.from(JSON.stringify([row.createdAt.toISOString(), row.id])).toString('base64url');

export function decodeCursor(cursor) {
  try {
    const [iso, id] = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    const createdAt = new Date(iso);
    if (typeof id !== 'string' || Number.isNaN(createdAt.getTime())) throw new Error('bad cursor');
    return { createdAt, id };
  } catch {
    throw badRequest('INVALID_CURSOR', 'This page link is no longer valid. Go back to the first page.');
  }
}

/** Keyset pagination, newest first, with id as the tie-breaker. */
export async function paginate(model, { where = {}, page, ...args }) {
  const back = page.direction === 'prev' && Boolean(page.cursor);
  let keyset = {};
  if (page.cursor) {
    const { createdAt, id } = decodeCursor(page.cursor);
    const op = back ? 'gt' : 'lt';
    keyset = { OR: [{ createdAt: { [op]: createdAt } }, { createdAt, id: { [op]: id } }] };
  }
  const order = back ? 'asc' : 'desc';

  const [rows, total] = await Promise.all([
    model.findMany({
      ...args,
      where: { AND: [where, keyset] },
      orderBy: [{ createdAt: order }, { id: order }],
      take: page.limit + 1, // one extra row tells us whether there is another page
    }),
    model.count({ where }),
  ]);

  const more = rows.length > page.limit;
  const data = rows.slice(0, page.limit);
  if (back) data.reverse();

  const hasNext = back ? true : more;
  const hasPrev = back ? more : Boolean(page.cursor);
  return {
    data,
    pageInfo: {
      total,
      limit: page.limit,
      hasMore: hasNext,
      nextCursor: hasNext && data.length ? encodeCursor(data.at(-1)) : null,
      prevCursor: hasPrev && data.length ? encodeCursor(data[0]) : null,
    },
  };
}
