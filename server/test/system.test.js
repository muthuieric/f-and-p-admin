import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { purgeLocations } from '../src/jobs.js';
import { rankRiders } from '../src/services/dispatch.js';
import { deliveryCode } from '../src/services/deliveryOtp.js';
import { createMpesaClient } from '../src/services/mpesaService.js';
import { checkDue } from '../src/services/payments.js';
import { parseKg, priceOf } from '../src/services/pricing.js';
import { csvCell } from '../src/services/reports.js';
import { createSmsSender } from '../src/services/sms.js';
import { CALLBACK_SECRET, buildApp, callbackBody, migrate, prisma, reset, seedDriver, seedShipment } from './helpers.js';

before(migrate);
beforeEach(reset);
after(() => prisma.$disconnect());

const ADMIN = 'admin:user_a';
const RIDER = 'driver:user_d1';
const CUSTOMER = 'customer:user_c';
const JPG = 'data:image/jpeg;base64,/9j/4AAQ';
const ago = (minutes) => new Date(Date.now() - minutes * 60_000);
const settle = () => new Promise((r) => setTimeout(r, 30));

describe('unanswered M-Pesa payments', () => {
  const setup = async (answer, { minutes = 5 } = {}) => {
    const queries = [];
    const built = buildApp({ mpesa: { stkPush: async () => ({}), stkQuery: async (id) => { queries.push(id); return answer; } } });
    const s = await seedShipment({ amountDue: 300, checkoutRequestId: 'ws_1' });
    await prisma.payment.create({ data: { shipmentId: s.id, trackingNumber: s.trackingNumber, checkoutRequestId: 'ws_1', amount: 300, createdAt: ago(minutes) } });
    const now = () => prisma.shipment.findUnique({ where: { id: s.id } });
    return { ...built, queries, s, now };
  };

  it('settles a payment whose confirmation never came, then adds the receipt if it does', async () => {
    const { payments, as, now } = await setup({ resultCode: 0, resultDesc: 'OK' });
    await payments.checkUnanswered();
    let s = await now();
    assert.deepEqual([s.paymentStatus, Number(s.amountPaid), s.mpesaReceipt], ['Paid', 300, null]);
    assert.equal((await as(ADMIN).get('/api/payments?status=Check')).body.data.length, 1);

    await as().post(`/api/mpesa/callback?secret=${CALLBACK_SECRET}`).send(callbackBody('ws_1', { amount: 300, receipt: 'LATE1' }));
    s = await now();
    assert.deepEqual([s.paymentStatus, s.mpesaReceipt], ['Paid', 'LATE1']);
    assert.equal((await as(ADMIN).get('/api/payments?status=Check')).body.data.length, 0);
    assert.equal(await prisma.auditLog.count({ where: { action: 'payment.paid' } }), 1);
  });

  it('marks a cancelled prompt as failed', async () => {
    const { payments, now } = await setup({ resultCode: 1032, resultDesc: 'Request cancelled by user' });
    await payments.checkUnanswered();
    assert.equal((await now()).paymentStatus, 'Failed');
  });

  it('leaves it open without an answer, asks less and less often, and flags it for dispatch', async () => {
    const { payments, as, queries, now } = await setup(null, { minutes: 90 });
    await payments.checkUnanswered();
    await payments.checkUnanswered();
    assert.equal(queries.length, 1);
    assert.equal((await now()).paymentStatus, 'Pending');
    assert.equal((await as(ADMIN).get('/api/payments?status=Check')).body.data.length, 1);
    const p = (checks, minutes) => ({ checks, checkedAt: ago(minutes), createdAt: ago(500) });
    assert.deepEqual([checkDue(p(1, 2)), checkDue(p(4, 7)), checkDue(p(4, 9))], [true, false, true]);
  });

  it('does not ask about a prompt that is still on the phone', async () => {
    const { payments, queries } = await setup({ resultCode: 0 }, { minutes: 1 });
    await payments.checkUnanswered();
    assert.equal(queries.length, 0);
  });

  it('never mistakes "still processing" or an error for a result', async () => {
    const ask = (post) => createMpesaClient({ MPESA_ENV: 'sandbox', MPESA_SHORTCODE: '1', MPESA_PASSKEY: 'k' }, { get: async () => ({ data: { access_token: 't', expires_in: '3599' } }), post }).stkQuery('ws');
    assert.equal(await ask(async () => { throw Object.assign(new Error('500'), { response: { status: 500, data: { errorCode: '500.001.1001' } } }); }), null);
    assert.equal(await ask(async () => ({ data: { ResponseCode: '0' } })), null);
    assert.equal(await ask(async () => ({ data: { ResponseCode: '0', ResultCode: '4999' } })), null);
    assert.deepEqual(await ask(async () => ({ data: { ResponseCode: '0', ResultCode: '1032', ResultDesc: 'Cancelled' } })), { resultCode: 1032, resultDesc: 'Cancelled' });
  });
});

describe('texts to the receiver', () => {
  const SMS = { env: { AT_USERNAME: 'fp', AT_API_KEY: 'k', WEB_URL: 'https://fp.test/' } };
  const start = async (built, extra = {}, body = {}) => {
    const d = await seedDriver();
    const s = await seedShipment({ driverId: d.id, status: 'Warehouse', receiverPhone: '0712 345 678', createdAt: ago(600), ...extra });
    await built.as(RIDER).put(`/api/shipments/${s.id}/secure`).send({ status: 'In Transit', ...body });
    await settle();
    return s;
  };

  it('sends the link and code when the rider sets off', async () => {
    const built = buildApp(SMS);
    const s = await start(built);
    assert.equal(built.calls.sms.length, 1);
    const { to, message } = built.calls.sms[0];
    assert.equal(to, '254712345678');
    assert.ok(message.includes(`https://fp.test/track?number=${s.trackingNumber}`));
    assert.ok(message.includes(deliveryCode(built.config.DELIVERY_OTP_SECRET, s.id)));
    // Plain characters only: anything else more than halves what fits in one paid text
    assert.match(message, /^[\x20-\x7E]+$/);
  });
  it('stays silent when not set up, without a valid number, or long after the event', async () => {
    const off = buildApp();
    await start(off);
    assert.equal(off.calls.sms.length, 0);
    await reset();
    const on = buildApp(SMS);
    await start(on, { receiverPhone: 'ask at gate' });
    await reset();
    await start(on, {}, { occurredAt: ago(60).toISOString() });
    assert.equal(on.calls.sms.length, 0);
  });
  it('does not fail the delivery when the provider is down', async () => {
    const s = await start(buildApp({ ...SMS, sendSms: async () => { throw new Error('down'); } }));
    assert.equal((await prisma.shipment.findUnique({ where: { id: s.id } })).status, 'In Transit');
  });
  it('treats a refusal from the provider as a failure', async () => {
    const send = (statusCode, status) => createSmsSender({ AT_USERNAME: 'sandbox', AT_API_KEY: 'k' }, { post: async (url) => { assert.ok(url.includes('sandbox')); return { data: { SMSMessageData: { Recipients: [{ statusCode, status }] } } }; } })('254712345678', 'hi');
    await send(101, 'Success');
    await assert.rejects(send(405, 'InsufficientBalance'), /InsufficientBalance/);
  });
});

describe('prices', () => {
  const RULES = { enabled: true, base: 200, includedKm: 3, perKm: 40, includedKg: 5, perKg: 20, minimum: 250, roundTo: 10 };
  const PINS = { pickupLat: -1.28, pickupLng: 36.82, destLat: -1.26, destLng: 36.8 };
  const far = { geocoder: { route: async () => ({ distanceM: 9_400, durationS: 1, path: [], estimated: false }) } };
  const book = { receiverName: 'R', destination: 'Karen', paymentMethod: 'COD', weight: '7.5kg', ...PINS };

  it('adds distance and weight, and rounds up', () => {
    assert.equal(priceOf(RULES, 2, 1), 250); // the minimum
    assert.equal(priceOf(RULES, 9.4, 7.5), 520); // 200 + 6.4 x 40 + 3 x 20 = 516
    assert.equal(priceOf({ ...RULES, roundTo: 1, minimum: 0 }, 3, null), 200);
  });
  it('reads weights the way people type them', () => {
    assert.deepEqual(['5 kg', '500g', '2,5', '10KG', 'heavy', '', null].map(parseKg), [5, 0.5, 2.5, 10, null, null, null]);
  });
  it('charges the customer exactly what was quoted', async () => {
    const { as } = buildApp(far);
    assert.equal((await as(CUSTOMER).post('/api/portal/quote').send(PINS)).body.amount, null);
    assert.equal((await as(ADMIN).put('/api/settings/pricing').send(RULES)).status, 200);
    const quote = (await as(CUSTOMER).post('/api/portal/quote').send({ ...PINS, weight: '7.5kg' })).body;
    assert.deepEqual(quote, { amount: 520, distanceKm: 9.4, pin: { issue: null, km: null } });
    const { shipmentId } = (await as(CUSTOMER).post('/api/portal/my-shipments').send({ ...book, quotedAmount: 520 })).body;
    assert.equal(Number((await prisma.shipment.findUnique({ where: { id: shipmentId } })).amountDue), 520);
    // Prices went up while the form was open
    await as(ADMIN).put('/api/settings/pricing').send({ ...RULES, base: 400 });
    const stale = await as(CUSTOMER).post('/api/portal/my-shipments').send({ ...book, quotedAmount: 520 });
    assert.equal(stale.body.code, 'PRICE_CHANGED');
    assert.equal(await prisma.shipment.count(), 1);
  });
  it('lets dispatch override it, and leaves unpinned addresses unpriced', async () => {
    const { as } = buildApp(far);
    await as(ADMIN).put('/api/settings/pricing').send(RULES);
    const create = async (data) => (await as(ADMIN).post('/api/shipments').send({ sender: 'S', ...book, ...data })).body.amountDue;
    assert.equal(await create({ amountDue: 99 }), '99');
    assert.equal(await create({}), '520');
    assert.equal(await create({ destLat: null }), null);
  });
  it('refuses rules that would make everything free', async () => {
    const { as } = buildApp();
    assert.equal((await as(ADMIN).put('/api/settings/pricing').send({ ...RULES, base: 0, minimum: 0 })).status, 400);
  });
});

describe('dispatch help', () => {
  it('prefers riders who are near, free and online', () => {
    const at = { lat: -1.28, lng: 36.82 };
    const rider = (name, lat, openJobs, minutes = 1) => ({ id: name, name, lastLat: lat, lastLng: 36.82, lastLocationAt: ago(minutes), openJobs });
    const ranked = rankRiders([rider('offline', -1.28, 0, 500), rider('far', -1.4, 0), rider('busy', -1.281, 5), rider('near', -1.29, 0)], at);
    assert.deepEqual(ranked.map((r) => r.name), ['near', 'busy', 'far', 'offline']);
    assert.equal(ranked[0].distanceKm, 1.1);
    assert.equal('lastLat' in ranked[0], false);
  });
  it('suggests riders for a shipment, counting their open jobs', async () => {
    const { as } = buildApp();
    const d = await seedDriver(1, { lastLat: -1.28, lastLng: 36.82, lastLocationAt: new Date() });
    await seedDriver(2, { status: 'Inactive' });
    await seedShipment({ driverId: d.id });
    const s = await seedShipment({ pickupLat: -1.28, pickupLng: 36.82 });
    const { body } = await as(ADMIN).get(`/api/shipments/${s.id}/suggested-drivers`);
    assert.deepEqual(body.map((r) => [r.id, r.openJobs, r.distanceKm]), [[d.id, 1, 0]]);
  });
  it('assigns several jobs, and says which it could not', async () => {
    const { as, calls } = buildApp();
    const d = await seedDriver();
    await prisma.pushToken.create({ data: { token: 'ExponentPushToken[x]', driverId: d.id } });
    const [a, b, done] = [await seedShipment(), await seedShipment(), await seedShipment({ status: 'Delivered' })];
    const { body } = await as(ADMIN).post('/api/shipments/assign').send({ shipmentIds: [a.id, b.id, done.id, 'gone'], driverId: d.id });
    assert.deepEqual(body.assigned, [a.id, b.id]);
    assert.deepEqual(body.skipped.map((x) => x.reason), ['Already delivered', 'Deleted']);
    assert.equal((await prisma.shipment.findUnique({ where: { id: done.id } })).driverId, null);
    await settle();
    assert.equal(calls.pushes.length, 2);
    const off = await seedDriver(2, { status: 'On Leave' });
    assert.equal((await as(ADMIN).post('/api/shipments/assign').send({ shipmentIds: [a.id], driverId: off.id })).status, 400);
  });
});

describe('photo proof', () => {
  it('completes a delivery left with somebody, once, and tells the receiver', async () => {
    const { as, calls } = buildApp({ env: { AT_USERNAME: 'fp', AT_API_KEY: 'k' } });
    const d = await seedDriver();
    const s = await seedShipment({ driverId: d.id, status: 'In Transit', receiverPhone: '0712345678' });
    const send = (body) => as(RIDER).post(`/api/shipments/${s.id}/photo`).send(body);
    assert.equal((await send({ photo: JPG })).status, 400); // who took it?
    assert.equal((await send({ photo: 'https://evil.test/x.jpg', receivedBy: 'Guard' })).status, 400);
    const { body } = await send({ photo: JPG, receivedBy: 'Guard, Gate B' });
    assert.deepEqual([body.status, body.podMethod, body.receivedBy], ['Delivered', 'photo', 'Guard, Gate B']);
    assert.ok(body.photoUrl);
    await send({ photo: JPG, receivedBy: 'Guard, Gate B' });
    await settle();
    assert.equal(calls.photos.length, 1);
    assert.match(calls.sms[0].message, /left with Guard, Gate B/);
  });
  it('is refused before the delivery has started', async () => {
    const { as, calls } = buildApp();
    const d = await seedDriver();
    const s = await seedShipment({ driverId: d.id, status: 'Collected' });
    assert.equal((await as(RIDER).post(`/api/shipments/${s.id}/photo`).send({ photo: JPG, receivedBy: 'G' })).status, 409);
    assert.equal(calls.photos.length, 0);
  });
});

describe('reports', () => {
  const day = (iso) => new Date(`${iso}+03:00`);
  it('counts by Nairobi day, rider and reason', async () => {
    const { as } = buildApp();
    const d = await seedDriver();
    const base = { driverId: d.id, createdAt: day('2026-06-01T08:00') };
    await seedShipment({ ...base, status: 'Delivered', acceptedAt: day('2026-06-01T09:00'), deliveredAt: day('2026-06-01T10:00') });
    await seedShipment({ ...base, status: 'Delivered', acceptedAt: day('2026-06-02T21:00'), deliveredAt: day('2026-06-02T23:30') }); // late, still the 2nd in Nairobi
    await seedShipment({ ...base, status: 'Delivered', deliveredAt: day('2026-06-03T00:10') }); // the next day
    const f = await seedShipment({ ...base, status: 'Failed', failureReason: 'Gate locked' });
    await prisma.$executeRaw`UPDATE "Shipment" SET "updatedAt" = '2026-06-02 09:00' WHERE id = ${f.id}`;
    const pay = (data) => prisma.payment.create({ data: { trackingNumber: 'X', amount: 100, createdAt: day('2026-06-02T09:00'), ...data } });
    await pay({ checkoutRequestId: '1', status: 'Paid', amountPaid: 100, mpesaReceipt: 'A', completedAt: day('2026-06-02T09:01') });
    await pay({ checkoutRequestId: '2', status: 'Mismatch', amountPaid: 1 });
    const { body } = await as(ADMIN).get('/api/reports?from=2026-06-01&to=2026-06-02');
    assert.deepEqual([body.booked, body.delivered, body.failed, body.late, body.collected, body.paymentsToCheck], [4, 2, 1, 1, 100, 1]);
    assert.deepEqual(body.riders, [{ id: d.id, name: 'Driver 1', delivered: 2, failed: 1, late: 1, pay: 0, rating: null, averageMinutes: 105 }]);
    assert.deepEqual(body.reasons, [{ reason: 'Gate locked', count: 1 }]);
    assert.equal((await as(ADMIN).get('/api/reports?from=2026-06-02&to=2026-06-01')).status, 400);
  });
  it('downloads a CSV that a spreadsheet cannot run', async () => {
    const { as } = buildApp();
    await seedShipment({ receiverName: '=HYPERLINK("http://evil")', destination: 'Karen, Nairobi', createdAt: day('2026-06-01T08:00') });
    const res = await as(ADMIN).get('/api/reports/shipments.csv?from=2026-06-01&to=2026-06-01');
    assert.match(res.headers['content-type'], /text\/csv/);
    assert.ok(res.text.includes(`"'=HYPERLINK(""http://evil"")","Karen, Nairobi"`));
    assert.ok(res.text.includes('"2026-06-01 08:00"'));
    assert.deepEqual([csvCell(-5), csvCell(null), csvCell('+254')], ['"-5"', '""', `"'+254"`]);
  });
});

it('deletes only old rider positions, and keeps the last known one', async () => {
  const d = await seedDriver(1, { lastLat: -1, lastLng: 36, lastLocationAt: ago(200 * 1440) });
  const at = (days) => prisma.location.create({ data: { driverId: d.id, latitude: -1, longitude: 36, createdAt: ago(days * 1440) } });
  await at(91); await at(200); const kept = await at(89);
  assert.equal(await purgeLocations(prisma, 90), 2);
  assert.deepEqual((await prisma.location.findMany()).map((l) => l.id), [kept.id]);
  assert.equal((await prisma.driver.findUnique({ where: { id: d.id } })).lastLat, -1);
});
