import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { alertsFor, createExpoSender } from '../src/services/jobAlerts.js';
import { buildApp, migrate, prisma, reset, seedDriver, seedShipment } from './helpers.js';

before(migrate);
beforeEach(reset);
after(() => prisma.$disconnect());

const ADMIN = 'admin:user_a';
const token = (n) => `ExponentPushToken[phone-${n}]`;
const until = async (check) => {
  for (let i = 0; i < 100 && !(await check()); i++) await new Promise((r) => setTimeout(r, 10));
  assert.ok(await check(), 'timed out');
};
const job = (data) => ({ id: 's1', trackingNumber: 'FPTEST', status: 'Pending', driverId: 'a', destination: 'Westlands', ...data });
const summary = (alerts) => alerts.map((a) => `${a.driverId}: ${a.title}`);

describe('who is alerted', () => {
  it('tells the new rider and the previous one', () => {
    assert.deepEqual(summary(alertsFor(null, job())), ['a: New job']);
    assert.deepEqual(summary(alertsFor(job(), job({ driverId: 'b' }))), ['a: Job removed', 'b: New job']);
    assert.deepEqual(summary(alertsFor(job(), null)), ['a: Job removed']);
    assert.deepEqual(summary(alertsFor(job(), job({ status: 'Failed' }))), ['a: Job removed']);
    assert.deepEqual(summary(alertsFor(job({ status: 'Failed' }), job())), ['a: New job']);
  });
  it('mentions changes the rider must act on, and stays quiet otherwise', () => {
    assert.deepEqual(summary(alertsFor(job(), job({ destination: 'Karen' }))), ['a: Job changed']);
    assert.deepEqual(alertsFor(job(), job({ amountDue: 5 })), []);
    assert.deepEqual(alertsFor(null, job({ driverId: null })), []);
    assert.deepEqual(alertsFor(job({ status: 'Delivered' }), null), []);
  });
  it('only links to jobs the rider can still open', () => {
    const [lost, gained] = alertsFor(job(), job({ driverId: 'b' }));
    assert.deepEqual([lost.data, gained.data], [{}, { shipmentId: 's1' }]);
  });
});

describe('job alerts', () => {
  it('registers a phone, then alerts it without personal data', async () => {
    const { as, calls } = buildApp();
    const d = await seedDriver();
    assert.equal((await as('driver:user_d1').post('/api/drivers/push-token').send({ token: token(1) })).status, 204);
    const s = await seedShipment({ receiverPhone: '0712345678' });
    await as(ADMIN).put(`/api/shipments/${s.id}`).send({ driverId: d.id });
    await until(() => calls.pushes.length === 1);
    assert.equal(calls.pushes[0].to, token(1));
    assert.deepEqual(calls.pushes[0].data, { shipmentId: s.id });
    assert.ok(!/0712345678|Receiver|Westlands|Shop/.test(JSON.stringify(calls.pushes)));
    assert.equal((await as(ADMIN).get('/api/drivers/list-all')).body.data[0].alertsOn, true);
  });

  it('moves a shared phone to the rider who signed in last', async () => {
    const { as } = buildApp();
    await seedDriver(1);
    const d2 = await seedDriver(2);
    for (const n of [1, 2]) await as(`driver:user_d${n}`).post('/api/drivers/push-token').send({ token: token(1) });
    // The first rider signing out late must not silence the second
    await as('driver:user_d1').delete('/api/drivers/push-token').send({ token: token(1) });
    assert.deepEqual((await prisma.pushToken.findMany()).map((t) => t.driverId), [d2.id]);
    await as('driver:user_d2').delete('/api/drivers/push-token').send({ token: token(1) });
    assert.equal(await prisma.pushToken.count(), 0);
  });

  it('refuses anything that is not an Expo token, and callers who are not riders', async () => {
    const { as } = buildApp();
    await seedDriver();
    assert.equal((await as('driver:user_d1').post('/api/drivers/push-token').send({ token: 'https://evil.test' })).status, 400);
    assert.equal((await as('customer:user_c').post('/api/drivers/push-token').send({ token: token(1) })).status, 403);
    assert.equal((await as(null).delete('/api/drivers/push-token').send({ token: token(1) })).status, 401);
  });

  it('forgets phones without the app, and still saves the change when sending fails', async () => {
    const d = await seedDriver();
    await prisma.pushToken.create({ data: { token: token(1), driverId: d.id } });
    const failing = buildApp({ sendPush: async () => { throw new Error('Expo is down'); } });
    const create = (app) => app.as(ADMIN).post('/api/shipments').send({ sender: 'Shop', receiverName: 'R', destination: 'Karen', driverId: d.id });
    assert.equal((await create(failing)).status, 201);
    assert.equal((await create(buildApp({ sendPush: async (m) => m.map((x) => x.to) }))).status, 201);
    await until(async () => (await prisma.pushToken.count()) === 0);
  });

  it('reads which phones are gone from the Expo reply', async () => {
    const send = createExpoSender({
      chunkPushNotifications: (m) => [m],
      sendPushNotificationsAsync: async () => [{ status: 'ok', id: '1' }, { status: 'error', details: { error: 'DeviceNotRegistered' } }, { status: 'error', details: { error: 'MessageRateExceeded' } }],
    });
    assert.deepEqual(await send([{ to: 'a' }, { to: 'b' }, { to: 'c' }]), ['b']);
  });
});

describe('dispatch changes', () => {
  it('starts a reopened job without the last attempt’s arrival or proof', async () => {
    const { as } = buildApp();
    const d = await seedDriver();
    const old = new Date('2026-01-01');
    const s = await seedShipment({ driverId: d.id, status: 'Failed', failureReason: 'Gate locked', acceptedAt: old, arrivedAt: old });
    const again = (await as(ADMIN).put(`/api/shipments/${s.id}`).send({ status: 'Pending' })).body;
    assert.deepEqual([again.failureReason, again.acceptedAt, again.arrivedAt], [null, null, null]);

    const done = await seedShipment({ driverId: d.id, status: 'Delivered', acceptedAt: old, arrivedAt: old, deliveredAt: old, podMethod: 'otp', signatureUrl: 'x' });
    const back = (await as(ADMIN).put(`/api/shipments/${done.id}`).send({ status: 'In Transit' })).body;
    assert.deepEqual([back.arrivedAt, back.deliveredAt, back.podMethod, back.signatureUrl], [null, null, null, null]);
    assert.ok(back.acceptedAt);
    const log = await prisma.auditLog.findFirst({ where: { entityId: done.id } });
    assert.deepEqual(log.metadata.previousProof, { method: 'otp', signatureUrl: 'x', photoUrl: null, receivedBy: null, deliveredAt: old.toISOString() });
    // A new signature is needed, and is kept
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    const redone = (await as('driver:user_d1').post(`/api/shipments/${done.id}/signature`).send({ signature: png })).body;
    assert.deepEqual([redone.status, redone.podMethod], ['Delivered', 'signature']);
  });
});
