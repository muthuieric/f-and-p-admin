import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { rangeStart } from '../src/routes/shipments.js';
import { loadConfig } from '../src/config.js';
import { buildApp, migrate, prisma, reset, seedShipment } from './helpers.js';
import { redact } from '../src/lib/logger.js';
import { decodeCursor } from '../src/lib/pagination.js';

before(migrate);
beforeEach(reset);
after(() => prisma.$disconnect());
const ADMIN = 'admin:user_a';

describe('pagination', () => {
  it('walks forwards and back without gaps, even with identical timestamps', async () => {
    const { as } = buildApp();
    const createdAt = new Date('2026-01-01T00:00:00Z');
    for (let i = 0; i < 7; i++) await seedShipment({ createdAt: i < 4 ? createdAt : new Date(createdAt.getTime() + i * 1000) });

    const seen = [];
    let cursor;
    let pages = [];
    do {
      const { body } = await as(ADMIN).get('/api/shipments').query({ limit: 3, ...(cursor && { cursor }) });
      assert.equal(body.pageInfo.total, 7);
      pages.push(body);
      seen.push(...body.data.map((s) => s.id));
      cursor = body.pageInfo.nextCursor;
    } while (cursor);
    assert.deepEqual(pages.map((p) => p.data.length), [3, 3, 1]);
    assert.equal(new Set(seen).size, 7);
    assert.equal(pages[0].pageInfo.prevCursor, null);
    assert.equal(pages[2].pageInfo.hasMore, false);

    const back = await as(ADMIN).get('/api/shipments').query({ limit: 3, cursor: pages[1].pageInfo.prevCursor, direction: 'prev' });
    assert.deepEqual(back.body.data, pages[0].data);
    assert.equal(back.body.pageInfo.prevCursor, null);
    assert.equal(back.body.pageInfo.hasMore, true);
  });

  it('caps page size and rejects bad cursors', async () => {
    const { as } = buildApp();
    assert.equal((await as(ADMIN).get('/api/shipments?limit=5000')).body.pageInfo.limit, 100);
    assert.equal((await as(ADMIN).get('/api/shipments?cursor=nonsense')).body.code, 'INVALID_CURSOR');
    assert.throws(() => decodeCursor(Buffer.from('["x",1]').toString('base64url')));
  });

  it('filters by search, status and driver', async () => {
    const { as } = buildApp();
    await seedShipment({ receiverName: 'Wanjiku', status: 'Delivered' });
    await seedShipment({ receiverName: 'Otieno' });
    const count = async (qs) => (await as(ADMIN).get(`/api/shipments?${qs}`)).body.pageInfo.total;
    assert.equal(await count('q=wanj'), 1);
    assert.equal(await count('status=Pending'), 1);
    assert.equal(await count('status=all&driverId=unassigned&range=today'), 2);
  });
});

describe('http behaviour', () => {
  it('returns problem details with a correlation id and no internals', async () => {
    const { as } = buildApp();
    const res = await as(ADMIN).post('/api/shipments').set('X-Correlation-Id', 'trace-12345').send({ sender: 'x' });
    assert.equal(res.status, 400);
    assert.match(res.headers['content-type'], /application\/problem\+json/);
    assert.equal(res.headers['x-correlation-id'], 'trace-12345');
    assert.equal(res.body.code, 'VALIDATION_FAILED');
    assert.ok(res.body.errors.some((e) => e.field === 'receiverName'));

    const broken = buildApp({ users: { get: async () => { throw new Error('secret internal detail'); } } });
    const crash = await broken.as('customer:user_c').get('/api/portal/my-shipments');
    assert.equal(crash.status, 500);
    assert.equal(crash.body.code, 'INTERNAL_ERROR');
    assert.ok(!JSON.stringify(crash.body).includes('secret internal detail'));
  });

  it('supports ETag revalidation on reads', async () => {
    const { as } = buildApp();
    await seedShipment();
    const first = await as(ADMIN).get('/api/shipments');
    assert.equal(first.headers['cache-control'], 'private, no-cache');
    assert.equal((await as(ADMIN).get('/api/shipments').set('If-None-Match', first.headers.etag)).status, 304);
  });

  it('sends security headers and only allows listed origins', async () => {
    const { as } = buildApp({ env: { CORS_ORIGINS: 'https://admin.example.com' } });
    const ok = await as().get('/api/health').set('Origin', 'https://admin.example.com');
    const bad = await as().get('/api/health').set('Origin', 'https://evil.example');
    assert.equal(ok.headers['access-control-allow-origin'], 'https://admin.example.com');
    assert.notEqual(bad.headers['access-control-allow-origin'], 'https://evil.example');
    assert.equal(ok.headers['x-content-type-options'], 'nosniff');
    assert.ok(ok.headers['strict-transport-security']);
  });

  it('rate limits public tracking', async () => {
    const { as } = buildApp();
    let last;
    for (let i = 0; i < 61; i++) last = await as().get('/api/track/FPNOPE1');
    assert.equal(last.status, 429);
    assert.equal(last.body.code, 'RATE_LIMITED');
  });

  it('refreshes dashboard numbers after a status change', async () => {
    const { as } = buildApp();
    const s = await seedShipment();
    assert.equal((await as(ADMIN).get('/api/dashboard/stats')).body.pendingCount, 1);
    await as(ADMIN).put(`/api/shipments/${s.id}`).send({ status: 'Failed', failureReason: 'Refused' });
    const { body } = await as(ADMIN).get('/api/dashboard/stats');
    assert.deepEqual([body.pendingCount, body.failedCount], [0, 1]);
  });

  it('counts bookings and deliveries by Nairobi day', async () => {
    const { as } = buildApp();
    const nairobiMidnight = new Date(rangeStart('today'));
    const day = (n, ms) => new Date(nairobiMidnight.getTime() - n * 86_400_000 + ms);
    await seedShipment({ createdAt: day(1, 0) });
    await seedShipment({ createdAt: day(1, -1000), status: 'Delivered', deliveredAt: day(1, 1000) });
    await seedShipment({ createdAt: day(20, 0) });
    const { body } = await as(ADMIN).get('/api/dashboard/stats');
    assert.equal(body.daily.length, 14);
    assert.deepEqual(body.daily.slice(-3).map((d) => [d.booked, d.delivered]), [[1, 0], [1, 1], [0, 0]]);
    assert.equal(body.daily.reduce((n, d) => n + d.booked, 0), 2);
    assert.deepEqual(body.byStatus, { Pending: 2, Delivered: 1 });
  });

  it('refuses unsafe production configuration', () => {
    const base = { DATABASE_URL: 'x', CLERK_SECRET_KEY: 'topsecret', NODE_ENV: 'production' };
    assert.throws(() => loadConfig(base), /CORS_ORIGINS/);
    assert.throws(() => loadConfig({ ...base, CORS_ORIGINS: 'https://a.b', MPESA_ENV: 'production' }), /MPESA_CALLBACK_SECRET/);
    assert.throws(() => loadConfig({ ...base, PORT: 'abc' }), (e) => !e.message.includes('topsecret'));
  });

  it('redacts personal data and secrets from logs', () => {
    const out = JSON.stringify(redact({ phoneNumber: '0712345678', note: 'call 254712345678 or a@b.co', url: '/cb?secret=abc', error: new Error('to a@b.co') }));
    for (const leak of ['712345678', 'a@b.co', 'secret=abc']) assert.ok(!out.includes(leak), leak);
  });
});
