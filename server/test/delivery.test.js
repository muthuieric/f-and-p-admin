import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, beforeEach, describe, it } from 'node:test';
import { io as connect } from 'socket.io-client';
import { createGeocoder } from '../src/services/geocoding.js';
import { deliveryCode } from '../src/services/deliveryOtp.js';
import { happenedAt } from '../src/services/shipments.js';
import { thin } from '../src/services/locations.js';
import { buildApp, migrate, prisma, reset, seedDriver, seedShipment } from './helpers.js';

before(migrate);
beforeEach(reset);
after(() => prisma.$disconnect());

const RIDER = 'driver:user_d1';
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const DEST = { destLat: -1.2676, destLng: 36.8108 };

describe('rider workflow', () => {
  it('accept, collect, transit, then signature completes the delivery', async () => {
    const { as, calls } = buildApp();
    const d = await seedDriver();
    const s = await seedShipment({ driverId: d.id, senderEmail: 'shop@example.test' });
    const move = (status) => as(RIDER).put(`/api/shipments/${s.id}/secure`).send({ status });
    assert.ok((await as(RIDER).post(`/api/shipments/${s.id}/accept`)).body.acceptedAt);
    for (const status of ['Collected', 'Warehouse', 'In Transit']) assert.equal((await move(status)).status, 200);
    const done = await as(RIDER).post(`/api/shipments/${s.id}/signature`).send({ signature: PNG });
    assert.equal(done.body.status, 'Delivered');
    assert.equal(done.body.podMethod, 'signature');
    await as(RIDER).post(`/api/shipments/${s.id}/signature`).send({ signature: PNG });
    assert.equal(calls.uploads.length, 1);
    assert.equal(calls.emails.length, 1);
  });

  it('still supports older app builds that mark Delivered before the signature, if allowed', async () => {
    const { as, calls } = buildApp({ env: { ALLOW_OLD_DRIVER_APP: 'true' } });
    const d = await seedDriver();
    const s = await seedShipment({ driverId: d.id, status: 'In Transit', senderEmail: 'shop@example.test' });
    await as(RIDER).put(`/api/shipments/${s.id}/secure`).send({ status: 'Delivered' });
    const res = await as(RIDER).post(`/api/shipments/${s.id}/signature`).send({ signature: PNG, trackingNumber: 'x' });
    assert.ok(res.body.signatureUrl);
    assert.equal(calls.emails.length, 1);
  });

  it('blocks skipped steps, unexplained failures and extra fields', async () => {
    const { as } = buildApp();
    const d = await seedDriver();
    const s = await seedShipment({ driverId: d.id });
    const put = (body) => as(RIDER).put(`/api/shipments/${s.id}/secure`).send(body);
    assert.equal((await put({ status: 'Delivered' })).body.code, 'INVALID_TRANSITION');
    assert.equal((await put({ status: 'Failed' })).body.code, 'REASON_REQUIRED');
    await put({ status: 'Collected', paymentStatus: 'Paid', driverId: null });
    const row = await prisma.shipment.findUnique({ where: { id: s.id } });
    assert.deepEqual([row.status, row.paymentStatus, row.driverId], ['Collected', 'Pending', d.id]);
  });

  it('completes with the customer code, never shows it to the rider, and limits guesses', async () => {
    const { as, config } = buildApp();
    const d = await seedDriver();
    const s = await seedShipment({ driverId: d.id, status: 'In Transit' });
    const code = deliveryCode(config.DELIVERY_OTP_SECRET, s.id);
    assert.ok(!JSON.stringify((await as(RIDER).get(`/api/shipments/${s.id}`)).body).includes(code));
    assert.equal((await as('admin:user_a').get(`/api/shipments/${s.id}`)).body.deliveryCode, code);
    const wrong = code === '000000' ? '000001' : '000000';
    const attempt = (c, id = s.id) => as(RIDER).post(`/api/shipments/${id}/verify-code`).send({ code: c });
    assert.equal((await attempt(wrong)).body.code, 'WRONG_CODE');
    assert.equal((await attempt(code)).body.podMethod, 'otp');

    const other = await seedShipment({ driverId: d.id, status: 'In Transit' });
    for (let i = 0; i < 5; i++) await attempt('000000', other.id);
    assert.equal((await attempt('000000', other.id)).status, 429);
  });

  it('will not delete a driver with active jobs, but can delete one with location history', async () => {
    const { as } = buildApp();
    const d = await seedDriver();
    await prisma.location.create({ data: { driverId: d.id, latitude: -1, longitude: 36 } });
    const s = await seedShipment({ driverId: d.id });
    const del = () => as('admin:user_a').delete(`/api/drivers/${d.id}`);
    assert.equal((await del()).body.code, 'DRIVER_HAS_ACTIVE_JOBS');
    await prisma.shipment.update({ where: { id: s.id }, data: { status: 'Delivered' } });
    assert.equal((await del()).status, 204);
  });
});

describe('work done without a signal', () => {
  it('records when it happened, not when it arrived', async () => {
    const { as } = buildApp();
    const d = await seedDriver();
    const hoursAgo = (h) => new Date(Date.now() - h * 3_600_000);
    const s = await seedShipment({ driverId: d.id, createdAt: hoursAgo(9) });
    const at = (h) => ({ occurredAt: hoursAgo(h).toISOString() });
    const url = `/api/shipments/${s.id}`;
    await as(RIDER).post(`${url}/accept`).send(at(5));
    for (const [status, h] of [['Collected', 4], ['Warehouse', 3], ['In Transit', 2]]) {
      assert.equal((await as(RIDER).put(`${url}/secure`).send({ status, ...at(h) })).status, 200);
    }
    const signed = at(1);
    const { body } = await as(RIDER).post(`${url}/signature`).send({ signature: PNG, ...signed });
    assert.equal(body.deliveredAt, signed.occurredAt);
    assert.ok(Math.abs(Date.parse(body.acceptedAt) - hoursAgo(5)) < 5000);
    const log = await prisma.auditLog.findFirst({ where: { entityId: s.id, metadata: { path: ['to'], equals: 'Delivered' } } });
    assert.equal(log.metadata.occurredAt, signed.occurredAt);
  });

  it('ignores times that cannot be right', async () => {
    const now = new Date('2026-06-10T12:00:00Z');
    const s = { createdAt: new Date('2026-06-10T08:00:00Z'), acceptedAt: null };
    const check = (t) => happenedAt(s, t && new Date(t), now).toISOString();
    assert.equal(check('2026-06-10T09:00:00Z'), '2026-06-10T09:00:00.000Z');
    for (const wrong of [undefined, '2026-06-10T12:00:01Z', '2026-06-10T07:00:00Z', '2020-01-01T00:00:00Z']) assert.equal(check(wrong), now.toISOString());
    const { as } = buildApp();
    const d = await seedDriver();
    const row = await seedShipment({ driverId: d.id });
    assert.equal((await as(RIDER).put(`/api/shipments/${row.id}/secure`).send({ status: 'Collected', occurredAt: 'yesterday' })).status, 200);
  });
});

describe('location and tracking', () => {
  it('thins dense points', () => {
    const at = (s, lat) => ({ lat, lng: 36.8, recordedAt: new Date(s * 1000) });
    assert.equal(thin([at(0, -1.28), at(2, -1.28001), at(4, -1.28002), at(6, -1.281), at(40, -1.281)], null).length, 3);
  });

  it('stores a queued batch in order and ignores stale points', async () => {
    const { as } = buildApp();
    const d = await seedDriver();
    const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
    const batch = (points) => as(RIDER).post('/api/locations/batch').send({ points });
    await batch([{ latitude: -1.27, longitude: 36.81, recordedAt: ago(10) }, { latitude: -1.28, longitude: 36.81, recordedAt: ago(300) }]);
    await batch([{ latitude: -1.5, longitude: 36.9, recordedAt: ago(600) }]);
    const row = await prisma.driver.findUnique({ where: { id: d.id } });
    assert.equal(row.lastLat, -1.27);
    assert.equal(await prisma.location.count(), 2);
  });

  it('marks arrival once inside the geofence', async () => {
    const { as } = buildApp();
    const d = await seedDriver();
    const s = await seedShipment({ driverId: d.id, status: 'In Transit', ...DEST });
    const at = (latitude, recordedAt) => as(RIDER).post('/api/locations').send({ latitude, longitude: 36.8108, recordedAt });
    await at(-1.28, new Date(Date.now() - 5000));
    assert.equal((await prisma.shipment.findUnique({ where: { id: s.id } })).arrivedAt, null);
    await at(-1.2677, new Date());
    assert.ok((await prisma.shipment.findUnique({ where: { id: s.id } })).arrivedAt);
  });

  it('public tracking hides personal data and degrades to the last known position', async () => {
    const { as } = buildApp();
    const old = await seedDriver(1, { lastLat: -1.28, lastLng: 36.8, lastLocationAt: new Date(Date.now() - 3_600_000) });
    const s = await seedShipment({ driverId: old.id, status: 'In Transit', receiverPhone: '0712345678', senderPhone: '0798765432', ...DEST });
    const { body } = await as().get(`/api/track/${s.trackingNumber.toLowerCase()}`);
    assert.equal(body.rider.lat, -1.28);
    assert.equal(body.route, null, 'no ETA from an hour-old position');
    assert.ok(!/0712345678|0798765432|Receiver|Driver/.test(JSON.stringify(body)));
    await prisma.driver.update({ where: { id: old.id }, data: { lastLocationAt: new Date() } });
    const fresh = await buildApp().as().get(`/api/track/${s.trackingNumber}`);
    assert.equal(fresh.body.route.durationS, 300);
  });

  it('falls back to a marked estimate when routing is down', async () => {
    const { config } = buildApp();
    const geo = createGeocoder(config, async () => { throw new Error('offline'); });
    const route = await geo.route({ lat: -1.28, lng: 36.8 }, { lat: -1.27, lng: 36.81 });
    assert.equal(route.estimated, true);
    assert.ok(route.durationS > 0);
    await assert.rejects(geo.search('westlands'), { code: 'MAP_PROVIDER_UNAVAILABLE' });
  });
});

describe('realtime', () => {
  it('trusts the token, not the payload, and scopes events to rooms', async () => {
    const ctx = buildApp();
    const [d1, d2] = [await seedDriver(1), await seedDriver(2)];
    const s = await seedShipment({ driverId: d1.id, status: 'In Transit' });
    const server = ctx.server();
    const io = ctx.attachRealtime(server);
    await new Promise((r) => server.listen(0, r));
    const url = `http://127.0.0.1:${server.address().port}`;
    const open = async (token) => {
      const c = connect(url, { transports: ['websocket'], auth: token ? { token } : {}, forceNew: true, reconnection: false });
      await once(c, 'connect');
      return c;
    };
    const clients = [];
    try {
      const [admin, rider, tracker, stranger] = [await open('admin:user_a'), await open(RIDER), await open(), await open('customer:user_x')];
      clients.push(admin, rider, tracker, stranger);
      tracker.emit('joinShipmentRoom', s.trackingNumber);
      stranger.emit('joinAdminRoom');
      stranger.emit('driverLocationUpdate', { driverId: d1.id, latitude: 0, longitude: 0 });
      let leaked = false;
      stranger.on('newLocation', () => { leaked = true; });
      await new Promise((r) => setTimeout(r, 100));

      const [toAdmin, toTracker] = [once(admin, 'newLocation'), once(tracker, 'newLocation')];
      rider.emit('driverLocationUpdate', { driverId: d2.id, latitude: -1.3, longitude: 36.8 });
      const [[a], [t]] = await Promise.all([toAdmin, toTracker]);
      assert.equal(a.driverId, d1.id);
      assert.equal(t.latitude, -1.3);
      assert.equal(t.driverId, undefined);
      assert.equal(leaked, false);
    } finally {
      clients.forEach((c) => c.disconnect());
      await io.close();
    }
  });

  it('refuses a socket with an invalid token', async () => {
    const ctx = buildApp();
    const server = ctx.server();
    const io = ctx.attachRealtime(server);
    await new Promise((r) => server.listen(0, r));
    const c = connect(`http://127.0.0.1:${server.address().port}`, { transports: ['websocket'], auth: { token: 'expired' }, reconnection: false });
    const [error] = await once(c, 'connect_error');
    assert.equal(error.message, 'UNAUTHENTICATED');
    c.close();
    await io.close();
  });
});
