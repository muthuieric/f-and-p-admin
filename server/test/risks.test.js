import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { after, before, beforeEach, describe, it } from 'node:test';
import { loadConfig } from '../src/config.js';
import { signLink, signProofLinks } from '../src/imagekit.js';
import { base32, counterAt, matchCounter, totp } from '../src/lib/totp.js';
import { createVault } from '../src/services/twoStep.js';
import { buildApp, migrate, prisma, reset, seedDriver, seedShipment } from './helpers.js';

const { io: connect } = createRequire(import.meta.url)('socket.io-client');
const ADMIN = 'admin:user_admin';
const SHOP = 'customer:user_shop';

before(migrate);
beforeEach(reset);
after(() => prisma.$disconnect());

const unbase32 = (text) => {
  const bits = [...text].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
  return Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
};

describe('two-step sign-in', () => {
  const app = () => buildApp({ env: { ADMIN_TWO_STEP: 'true' } });
  /** Sets it up for one sign-in, and returns what the admin's phone would hold. */
  async function enroll(as, token = ADMIN) {
    const { secret } = (await as(token).post('/api/two-step/setup')).body;
    const key = unbase32(secret);
    const res = await as(token).post('/api/two-step/confirm').send({ code: totp(key, counterAt() - 1) });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return { key, recoveryCodes: res.body.recoveryCodes, code: () => totp(key, counterAt()) };
  }

  it('makes the codes of the standard', () => {
    const key = Buffer.from('12345678901234567890');
    // RFC 6238, appendix B
    assert.deepEqual([59, 1111111109, 1111111111, 1234567890, 2000000000].map((s) => totp(key, Math.floor(s / 30))), ['287082', '081804', '050471', '005924', '279037']);
    assert.equal(base32(key), 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    assert.equal(matchCounter(key, totp(key, 5), 9 * 30_000), null);
  });

  it('a stolen admin sign-in opens nothing without a code', async () => {
    const { as } = app();
    await seedShipment({ id: 'ship_1' });
    for (const [method, path] of [
      ['get', '/api/shipments'], ['get', '/api/shipments/ship_1'], ['put', '/api/shipments/ship_1'], ['delete', '/api/shipments/ship_1'], ['get', '/api/drivers/list-all'], ['get', '/api/drivers/options'], ['get', '/api/customers'],
      ['get', '/api/payments'], ['get', '/api/payouts'], ['get', '/api/invoices'], ['get', '/api/claims'], ['get', '/api/audit'], ['get', '/api/vehicles'], ['get', '/api/dashboard'],
      ['get', '/api/reports?from=2026-01-01&to=2026-01-02'], ['put', '/api/settings/pricing'], ['post', '/api/users/set-role'], ['post', '/api/users/reset-two-step'], ['get', '/api/portal/my-shipments'], ['get', '/api/geo/search?q=karen'],
    ]) {
      const res = await as(ADMIN)[method](path);
      assert.ok(res.status === 404 || res.body.code === 'TWO_STEP_REQUIRED', `${method} ${path}: ${res.status} ${res.body.code}`);
      if (res.status === 404) assert.equal(res.body.detail, 'Endpoint not found.', path);
    }
    assert.ok(await prisma.shipment.findUnique({ where: { id: 'ship_1' } }));
  });

  it('opens this sign-in only, after a right code', async () => {
    const { as } = app();
    const phone = await enroll(as);
    assert.equal(phone.recoveryCodes.length, 8);
    assert.equal((await as(ADMIN).get('/api/shipments')).status, 200);
    const other = `${ADMIN}:sess_other`;
    assert.equal((await as(other).get('/api/shipments')).body.code, 'TWO_STEP_REQUIRED');
    assert.deepEqual((await as(other).get('/api/two-step')).body, { required: true, enabled: true, verified: false, recoveryCodesLeft: null });
    assert.equal((await as(other).post('/api/two-step/verify').send({ code: phone.code() })).status, 200);
    assert.equal((await as(other).get('/api/shipments')).status, 200);
  });

  it('refuses a code that was used before', async () => {
    const { as } = app();
    const phone = await enroll(as);
    const code = phone.code();
    const answers = await Promise.all(['a', 'b', 'c'].map((s) => as(`${ADMIN}:${s}`).post('/api/two-step/verify').send({ code })));
    assert.deepEqual(answers.map((r) => r.status).sort(), [200, 400, 400]);
  });

  it('stops guessing, also from new sign-ins', async () => {
    const { as } = app();
    const phone = await enroll(as);
    const wrong = phone.code() === '000000' ? '111111' : '000000';
    const statuses = [];
    for (let i = 0; i < 8; i++) statuses.push((await as(`${ADMIN}:s${i}`).post('/api/two-step/verify').send({ code: wrong })).status);
    assert.deepEqual(statuses, [400, 400, 400, 400, 400, 429, 429, 429]);
    assert.equal((await as(`${ADMIN}:s9`).post('/api/two-step/verify').send({ code: phone.code() })).status, 429);
  });

  it('cannot be set up again by a thief', async () => {
    const { as } = app();
    await enroll(as);
    assert.equal((await as(`${ADMIN}:thief`).post('/api/two-step/setup')).status, 409);
    assert.equal((await as(`${ADMIN}:thief`).post('/api/two-step/confirm').send({ code: '123456' })).status, 409);
    assert.equal((await as(SHOP).post('/api/two-step/setup')).status, 403);
  });

  it('takes each recovery code once', async () => {
    const { as } = app();
    const { recoveryCodes: [first, second] } = await enroll(as);
    const use = (s, code) => as(`${ADMIN}:${s}`).post('/api/two-step/verify').send({ code });
    assert.equal((await use('a', first.toLowerCase())).status, 200);
    assert.equal((await use('b', first)).status, 400);
    assert.equal((await use('b', second)).status, 200);
    assert.equal((await as(`${ADMIN}:b`).get('/api/two-step')).body.recoveryCodesLeft, 6);
  });

  it('is reset by another admin, who has entered a code, and never by yourself', async () => {
    const { as } = app();
    await enroll(as);
    await enroll(as, 'admin:user_two');
    assert.equal((await as('admin:user_three').post('/api/users/reset-two-step').send({ id: 'user_admin' })).status, 403);
    assert.equal((await as(ADMIN).post('/api/users/reset-two-step').send({ id: 'user_admin' })).status, 400);
    assert.equal((await as('admin:user_two').post('/api/users/reset-two-step').send({ id: 'user_admin' })).status, 200);
    assert.equal((await as(ADMIN).get('/api/shipments')).status, 403); // the old sign-in ends too
    await enroll(as);
  });

  it('keeps no readable secret, and fails closed when the server secret changes', async () => {
    const { as } = app();
    const { key, recoveryCodes, code } = await enroll(as);
    const row = JSON.stringify(await prisma.twoStep.findFirst());
    assert.ok(!row.includes(base32(key)) && !row.includes(key.toString('base64')) && !row.includes(recoveryCodes[0].replace('-', '')));
    const vault = createVault('x'.repeat(20));
    assert.throws(() => vault.open(vault.seal(key, 'user_a'), 'user_b')); // a row copied to another admin
    const changed = buildApp({ env: { ADMIN_TWO_STEP: 'true', TWO_STEP_SECRET: 'something-else-entirely' } });
    assert.equal((await changed.as(`${ADMIN}:new`).post('/api/two-step/verify').send({ code: code() })).status, 503);
    assert.equal((await changed.as(`${ADMIN}:new`).post('/api/two-step/setup')).status, 409);
  });

  it('ends after twelve hours', async () => {
    const { as } = app();
    await enroll(as);
    await prisma.twoStepSession.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    assert.equal((await as(ADMIN).get('/api/shipments')).body.code, 'TWO_STEP_REQUIRED');
  });

  it('sends no live updates before the code', async () => {
    const { as, server, attachRealtime } = app();
    const http = server();
    const io = attachRealtime(http);
    http.listen(0, '127.0.0.1');
    await once(http, 'listening');
    const open = async (token) => {
      const s = connect(`http://127.0.0.1:${http.address().port}`, { transports: ['websocket'], reconnection: false, forceNew: true, auth: { token } });
      await once(s, 'connect');
      return s;
    };
    const sockets = [];
    try {
      sockets.push(await open(`${ADMIN}:thief`));
      await new Promise((r) => setTimeout(r, 50));
      assert.equal(io.sockets.adapter.rooms.get('admin')?.size ?? 0, 0);
      await enroll(as);
      sockets.push(await open(ADMIN));
      await new Promise((r) => setTimeout(r, 50));
      assert.equal(io.sockets.adapter.rooms.get('admin')?.size, 1);
    } finally {
      sockets.forEach((s) => s.disconnect());
      await io.close();
    }
  });

  it('is on unless it is switched off, and needs a secret', () => {
    const env = { DATABASE_URL: 'x', CLERK_SECRET_KEY: 'x' };
    assert.throws(() => loadConfig(env), /TWO_STEP_SECRET/);
    assert.equal(loadConfig({ ...env, DELIVERY_OTP_SECRET: 'a'.repeat(16) }).ADMIN_TWO_STEP, true);
    assert.equal(loadConfig({ ...env, ADMIN_TWO_STEP: 'false' }).ADMIN_TWO_STEP, false);
  });
});

describe('proof files', () => {
  const BASE = 'https://ik.imagekit.io/fptest';
  const saved = { ...process.env };
  before(() => Object.assign(process.env, { IMAGEKIT_PUBLIC_KEY: 'public_x', IMAGEKIT_PRIVATE_KEY: 'private_x', IMAGEKIT_URL_ENDPOINT: BASE }));
  after(() => { for (const k of ['IMAGEKIT_PUBLIC_KEY', 'IMAGEKIT_PRIVATE_KEY', 'IMAGEKIT_URL_ENDPOINT']) (k in saved ? (process.env[k] = saved[k]) : delete process.env[k]); });

  it('get a signed link that ends within two hours', () => {
    const link = new URL(signLink(`${BASE}/signatures/a.png`));
    const left = Number(link.searchParams.get('ik-t')) - Date.now() / 1000;
    assert.ok(link.searchParams.get('ik-s') && left > 3500 && left <= 7201, `${left}`);
    assert.equal(Number(link.searchParams.get('ik-t')) % 3600, 0); // the same link all hour
    assert.equal(signLink('https://elsewhere.test/a.png'), 'https://elsewhere.test/a.png');
    assert.equal(signLink('https://ik.imagekit.io/fptest-evil/a.png'), 'https://ik.imagekit.io/fptest-evil/a.png');
    assert.equal(signProofLinks('note', `${BASE}/a.png`), `${BASE}/a.png`);
  });

  it('are signed in every answer, but not in the database', async () => {
    const { as } = buildApp();
    const driver = await seedDriver();
    const customer = await prisma.customer.create({ data: { clerkId: 'user_shop', shopName: 'Shop', email: 's@example.test' } });
    const url = `${BASE}/delivery-photos/p.jpg`;
    const s = await seedShipment({ status: 'Delivered', podMethod: 'photo', photoUrl: url, driverId: driver.id, customerId: customer.id });
    const signed = /ik-s=/;
    assert.match((await as(ADMIN).get(`/api/shipments/${s.id}`)).body.photoUrl, signed);
    assert.match((await as(ADMIN).get('/api/shipments')).body.data[0].photoUrl, signed);
    assert.match((await as(SHOP).get('/api/portal/my-shipments')).body.data[0].photoUrl, signed);
    assert.match((await as('driver:user_d1').get(`/api/shipments/${s.id}`)).body.photoUrl, signed);
    await as(ADMIN).put(`/api/shipments/${s.id}`).send({ status: 'In Transit' });
    const audit = (await as(ADMIN).get(`/api/audit?entityId=${s.id}`)).body.data;
    assert.match(audit.find((a) => a.metadata?.previousProof).metadata.previousProof.photoUrl, signed);
    assert.equal((await prisma.auditLog.findFirst({ where: { action: 'shipment.status_changed' } })).metadata.previousProof.photoUrl, url);
  });
});

describe('pins in the wrong place', () => {
  const CBD = { lat: -1.2864, lng: 36.8172 };
  const KAREN = { lat: -1.3197, lng: 36.7073 };
  const MOMBASA = { lat: -4.0435, lng: 39.6682 };
  const places = { karen: KAREN, mombasa: MOMBASA, cbd: CBD };
  const geocoder = {
    search: async (q) => (places[q.toLowerCase()] ? [{ label: q, ...places[q.toLowerCase()] }] : []),
    route: async () => ({ distanceM: 2000, durationS: 1, path: [] }),
  };
  const rules = { enabled: true, base: 200, includedKm: 0, perKm: 50, includedKg: 0, perKg: 0, minimum: 0, roundTo: 10 };
  const booking = (destination, pin, extra) => ({ pickupAddress: 'CBD', pickupLat: CBD.lat, pickupLng: CBD.lng, destination, destLat: pin.lat, destLng: pin.lng, receiverName: 'R', paymentMethod: 'COD', ...extra });
  async function start(env = {}) {
    const app = buildApp({ geocoder, env: { DEFAULT_SHIPMENT_AMOUNT: '100', ...env } });
    await app.as(ADMIN).put('/api/settings/pricing').send(rules);
    return app;
  }

  it('get no cheap price, and wait for dispatch', async () => {
    const { as, calls } = await start();
    const cheat = booking('Mombasa', CBD);
    assert.deepEqual((await as(SHOP).post('/api/portal/quote').send(cheat)).body, { amount: null, distanceKm: null, pin: { issue: 'delivery', km: 441 } });
    assert.equal((await as(SHOP).post('/api/portal/my-shipments').send({ ...cheat, quotedAmount: 300 })).body.code, 'PIN_FAR');

    const res = await as(SHOP).post('/api/portal/my-shipments').send({ ...cheat, paymentMethod: 'Prepaid', mpesaNumber: '0712345678' });
    assert.equal(res.status, 201);
    assert.match(res.body.paymentError, /price .* not been set/);
    assert.equal(calls.stk.length, 0); // not even the usual price
    const row = await prisma.shipment.findUnique({ where: { id: res.body.shipmentId } });
    assert.deepEqual([row.amountDue, row.pinIssue, row.pinIssueKm], [null, 'delivery', 441]);
    assert.deepEqual((await as(ADMIN).get('/api/shipments?pin=check')).body.data.map((s) => s.id), [row.id]);

    await as(ADMIN).put(`/api/shipments/${row.id}`).send({ amountDue: 4000 });
    assert.equal((await as(ADMIN).get('/api/shipments?pin=check')).body.data.length, 0);
  });

  it('are found for the pickup, in bulk, and through the shop API too', async () => {
    const { as } = await start();
    const far = { ...booking('CBD', CBD), pickupAddress: 'Mombasa' };
    await as(SHOP).post('/api/portal/bulk').send({ shipments: [far, booking('House 4, Karen, Nairobi', CBD)] });
    assert.deepEqual((await prisma.shipment.findMany({ orderBy: { createdAt: 'asc' } })).map((s) => [s.amountDue, s.pinIssue]), [[null, 'pickup'], [null, 'delivery']]);
    const { key } = (await as(SHOP).post('/api/portal/api-keys').send({ name: 'site' })).body;
    const quote = await as(key).post('/api/v1/quote').send(booking('Mombasa', CBD));
    assert.equal(quote.body.pin?.issue, 'delivery', JSON.stringify(quote.body));
  });

  it('leave honest bookings alone', async () => {
    const { as } = await start();
    for (const [address, issue] of [['Karen', null], ['Shop 9, Blue House, Karen, Nairobi', null], ['Near the big tree', 'unknown']]) {
      const { body } = await as(SHOP).post('/api/portal/my-shipments').send(booking(address, KAREN, { quotedAmount: 300 }));
      const row = await prisma.shipment.findUnique({ where: { id: body.shipmentId } });
      assert.deepEqual([Number(row.amountDue), row.pinIssue], [300, issue], address);
    }
    const broken = buildApp({ geocoder: { ...geocoder, search: async () => { throw new Error('down'); } } });
    assert.equal((await broken.as(SHOP).post('/api/portal/quote').send(booking('Karen', KAREN))).body.amount, 300);
  });

  it('are priced again when dispatch moves the pin', async () => {
    const { as } = await start();
    const { body } = await as(SHOP).post('/api/portal/my-shipments').send(booking('Mombasa', CBD));
    const fixed = await as(ADMIN).put(`/api/shipments/${body.shipmentId}`).send({ destLat: MOMBASA.lat, destLng: MOMBASA.lng });
    assert.deepEqual([Number(fixed.body.amountDue), fixed.body.pinIssue], [300, null]);
  });

  it('carry over to the return, without a price', async () => {
    const { as } = await start();
    const s = await seedShipment({ status: 'Failed', failedFrom: 'Collected', pickupAddress: 'CBD', pickupLat: 1, pickupLng: 36, destLat: 1, destLng: 36, pinIssue: 'delivery', pinIssueKm: 9 });
    const back = await as(ADMIN).post(`/api/shipments/${s.id}/return`).send({});
    assert.deepEqual([back.body.amountDue, back.body.pinIssue], [null, 'pickup']);
  });

  it('show up when the rider delivers far from them', async () => {
    const { as } = await start();
    const driver = await seedDriver();
    const deliver = async (at) => {
      const s = await seedShipment({ status: 'In Transit', driverId: driver.id, destLat: CBD.lat, destLng: CBD.lng });
      await prisma.location.deleteMany();
      if (at) await prisma.location.create({ data: { driverId: driver.id, latitude: at.lat, longitude: at.lng, recordedAt: new Date(Date.now() - 60_000) } });
      await as('driver:user_d1').post(`/api/shipments/${s.id}/photo`).send({ photo: `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString('base64')}`, receivedBy: 'Guard' });
      const row = await prisma.shipment.findUnique({ where: { id: s.id } });
      assert.equal(row.status, 'Delivered');
      return row;
    };
    assert.equal((await deliver(CBD)).deliveredOffKm, null);
    assert.equal((await deliver(null)).deliveredOffKm, null);
    const far = await deliver(KAREN);
    assert.ok(far.deliveredOffKm > 12 && far.deliveredOffKm < 14, `${far.deliveredOffKm}`);
    assert.equal((await as(ADMIN).get('/api/shipments?pin=check')).body.data.length, 1);
    await as(ADMIN).put(`/api/shipments/${far.id}`).send({ pinChecked: true });
    assert.equal((await as(ADMIN).get('/api/shipments?pin=check')).body.data.length, 0);
  });
});
