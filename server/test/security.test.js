import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, beforeEach, describe, it } from 'node:test';
import { io as connect } from 'socket.io-client';
import { socketAddress } from '../src/realtime.js';
import { receiverKey } from '../src/services/receiver.js';
import { CALLBACK_SECRET, buildApp, callbackBody, migrate, prisma, reset, seedDriver, seedShipment } from './helpers.js';

before(migrate);
beforeEach(reset);
after(() => prisma.$disconnect());

// Each test is an attack. It passes only if the attack fails.
const ADMIN = 'admin:user_a';
const RIDER = 'driver:user_d1';
const SHOP = 'customer:user_c';
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const PHONE = '0712345678';
const row = (id) => prisma.shipment.findUnique({ where: { id } });
const shop = (data = {}) => prisma.customer.create({ data: { clerkId: 'user_c', shopName: 'Shop', email: 'c@example.test', ...data } });

describe('attacks on deliveries', () => {
  it('walking a package across town, 4 km at a time, with the receiver’s link', async () => {
    const { as, config } = buildApp();
    const s = await seedShipment({ status: 'In Transit', destLat: -1.28, destLng: 36.8 });
    const key = receiverKey(config.DELIVERY_OTP_SECRET, s.id);
    for (let i = 1; i <= 5; i++) await as().post(`/api/track/${s.trackingNumber}/pin`).send({ key, lat: -1.28 - i * 0.036, lng: 36.8 });
    assert.ok(Math.abs((await row(s.id)).destLat + 1.28) < 0.05, 'the pin moved more than 5 km');
  });

  it('a rider marking a job delivered without any proof', async () => {
    const { as } = buildApp();
    const d = await seedDriver();
    const s = await seedShipment({ driverId: d.id, status: 'In Transit' });
    const res = await as(RIDER).put(`/api/shipments/${s.id}/secure`).send({ status: 'Delivered' });
    assert.equal(res.body.code, 'PROOF_REQUIRED');
    assert.equal((await row(s.id)).status, 'In Transit');
  });

  it('uploading something that is not a picture as proof', async () => {
    const { as, calls } = buildApp();
    const d = await seedDriver();
    const s = await seedShipment({ driverId: d.id, status: 'In Transit' });
    const html = Buffer.from('<script>alert(1)</script>').toString('base64');
    assert.equal((await as(RIDER).post(`/api/shipments/${s.id}/signature`).send({ signature: `data:image/png;base64,${html}` })).status, 400);
    assert.equal((await as(RIDER).post(`/api/shipments/${s.id}/photo`).send({ photo: `data:image/jpeg;base64,${html}`, receivedBy: 'x' })).status, 400);
    assert.equal(calls.uploads.length + calls.photos.length, 0);
  });

  it('another rider using up the code attempts of a job that is not theirs', async () => {
    const { as } = buildApp();
    const d = await seedDriver(1);
    await seedDriver(2);
    const s = await seedShipment({ driverId: d.id, status: 'In Transit' });
    const guess = (who) => as(who).post(`/api/shipments/${s.id}/verify-code`).send({ code: '000000' });
    for (let i = 0; i < 6; i++) await guess('driver:user_d2');
    assert.equal((await guess(RIDER)).body.code, 'WRONG_CODE');
  });
});

describe('attacks on privacy', () => {
  it('finding somebody’s exact home with only a tracking number', async () => {
    const { as, config } = buildApp({ geocoder: { route: async () => ({ distanceM: 1000, durationS: 300, path: [[-1.3, 36.8], [-1.26123, 36.80456]], estimated: false }) } });
    const d = await seedDriver(1, { lastLat: -1.3, lastLng: 36.8, lastLocationAt: new Date() });
    const s = await seedShipment({ driverId: d.id, status: 'In Transit', destLat: -1.26123, destLng: 36.80456 });
    const open = (await as().get(`/api/track/${s.trackingNumber}`)).body;
    assert.ok(!JSON.stringify(open).includes('26123'));
    assert.equal(open.route.durationS, 300); // the arrival time is still shown
    const key = receiverKey(config.DELIVERY_OTP_SECRET, s.id);
    const mine = await as().get(`/api/track/${s.trackingNumber}?key=${key}`);
    assert.equal(mine.body.destinationPoint.lat, -1.26123);
    assert.match(mine.headers['cache-control'], /private|no-store/);
    // Asking with the key first must not put the point in the public answer
    assert.ok(!JSON.stringify((await as().get(`/api/track/${s.trackingNumber}`)).body).includes('26123'));
  });

  it('a rider collecting customers’ phone numbers from old jobs', async () => {
    const { as } = buildApp();
    const d = await seedDriver();
    const s = await seedShipment({ driverId: d.id, status: 'Delivered', receiverPhone: PHONE, senderPhone: PHONE });
    await prisma.$executeRaw`UPDATE "Shipment" SET "updatedAt" = now() - interval '3 days'`;
    for (const path of ['/api/drivers/tasks?scope=done', '/api/drivers', `/api/shipments/${s.id}`]) {
      assert.ok(!JSON.stringify((await as(RIDER).get(path)).body).includes(PHONE), path);
    }
  });
});

describe('attacks on money', () => {
  it('bombarding one phone with M-Pesa prompts from many shipments', async () => {
    const { as, calls } = buildApp();
    const me = await shop();
    for (let i = 0; i < 8; i++) {
      const s = await seedShipment({ customerId: me.id, amountDue: 10 });
      await as(SHOP).post('/api/mpesa/stkpush').send({ shipmentId: s.id, phoneNumber: PHONE });
    }
    assert.ok(calls.stk.length <= 5, `${calls.stk.length} prompts were sent`);
  });

  it('going over an account limit by booking many times at the same moment', async () => {
    const { as } = buildApp();
    await shop({ accountEnabled: true, accountLimit: 1000 });
    await as(ADMIN).put('/api/settings/pricing').send({ enabled: true, base: 600, includedKm: 99, perKm: 0, includedKg: 0, perKg: 0, minimum: 0, roundTo: 10 });
    const body = { receiverName: 'R', destination: 'Karen', paymentMethod: 'Account', pickupLat: -1.28, pickupLng: 36.8, destLat: -1.3, destLng: 36.7 };
    await Promise.all(Array.from({ length: 6 }, () => as(SHOP).post('/api/portal/my-shipments').send(body)));
    assert.equal(await prisma.shipment.count(), 1);
  });

  it('a second payment for the same shipment disappearing without a trace', async () => {
    const { as } = buildApp();
    const s = await seedShipment({ amountDue: 100, checkoutRequestId: 'ws_b' });
    for (const id of ['ws_a', 'ws_b']) await prisma.payment.create({ data: { shipmentId: s.id, trackingNumber: s.trackingNumber, checkoutRequestId: id, amount: 100 } });
    const pay = (id, receipt) => as().post(`/api/mpesa/callback?secret=${CALLBACK_SECRET}`).send(callbackBody(id, { amount: 100, receipt }));
    await pay('ws_b', 'FIRST');
    await pay('ws_a', 'SECOND');
    assert.equal((await row(s.id)).mpesaReceipt, 'FIRST');
    const { data } = (await as(ADMIN).get('/api/payments?status=Check')).body;
    assert.deepEqual(data.map((p) => p.mpesaReceipt), ['SECOND']);
  });

  it('running up the map bill from one free account', async () => {
    let lookups = 0;
    const { as } = buildApp({ env: { MAP_LOOKUPS_PER_DAY: '20' }, geocoder: { search: async () => { lookups++; return []; }, route: async () => { lookups++; return { distanceM: 1, durationS: 1, path: [] }; } } });
    const point = (i) => ({ pickupLat: -1.28, pickupLng: 36.8, destLat: -1.3 - i / 1000, destLng: 36.7 });
    await as(ADMIN).put('/api/settings/pricing').send({ enabled: true, base: 600, includedKm: 99, perKm: 0, includedKg: 0, perKg: 0, minimum: 0, roundTo: 10 });
    for (let i = 0; i < 15; i++) await as(SHOP).get(`/api/geo/search?q=place${i}`);
    for (let i = 0; i < 15; i++) await as(SHOP).post('/api/portal/quote').send(point(i));
    assert.ok(lookups <= 20, `${lookups} lookups`);
    assert.equal((await as('customer:user_x').get('/api/geo/search?q=abc')).status, 200); // others are not affected
  });
});

describe('attacks on the service', () => {
  it('causing server errors with characters the database cannot store', async () => {
    const { as } = buildApp();
    assert.equal((await as(ADMIN).get('/api/shipments?q=%00')).status, 400);
    assert.equal((await as(SHOP).post('/api/portal/my-shipments').send({ receiverName: 'a\u0000b', destination: 'Karen', paymentMethod: 'COD' })).status, 400);
  });

  it('hiding behind a made-up address to open more connections', () => {
    const socket = (header) => ({ handshake: { address: '10.0.0.1', headers: { 'x-forwarded-for': header } } });
    // The proxy adds the real address at the end; everything before it is the visitor's own claim
    assert.equal(socketAddress(socket('6.6.6.6, 41.90.1.2'), 1), '41.90.1.2');
    assert.equal(socketAddress(socket('6.6.6.6'), 0), '10.0.0.1');
  });

  it('opening hundreds of live connections from one address', async () => {
    const { server, attachRealtime } = buildApp();
    const http = server();
    const io = attachRealtime(http);
    http.listen(0, '127.0.0.1');
    await once(http, 'listening');
    const sockets = Array.from({ length: 60 }, () => connect(`http://127.0.0.1:${http.address().port}`, { transports: ['websocket'], reconnection: false, forceNew: true }));
    try {
      await Promise.all(sockets.map((s) => Promise.race([once(s, 'connect'), once(s, 'connect_error')])));
      const open = io.sockets.sockets.size;
      assert.ok(open >= 20 && open <= 50, `${open} connections were open`);
    } finally {
      sockets.forEach((s) => s.disconnect());
      await io.close();
    }
  });
});
