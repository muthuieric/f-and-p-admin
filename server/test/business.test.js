import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { forgetPoints } from '../src/jobs.js';
import { slotWindow } from '../src/lib/slots.js';
import { monthEnd } from '../src/services/finance.js';
import { createGeocoder } from '../src/services/geocoding.js';
import { receiverKey } from '../src/services/receiver.js';
import { payOf, weekStart } from '../src/services/riderPay.js';
import { CALLBACK_SECRET, buildApp, callbackBody, migrate, prisma, reset, seedDriver, seedShipment } from './helpers.js';

before(migrate);
beforeEach(reset);
after(() => prisma.$disconnect());

const ADMIN = 'admin:user_a';
const RIDER = 'driver:user_d1';
const SHOP = 'customer:user_c';
const OTHER = 'customer:user_x';
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const PHONE = '0712345678';
const DAY = 86_400_000;
const ago = (days) => new Date(Date.now() - days * DAY);
const settle = () => new Promise((r) => setTimeout(r, 30));
const tomorrow = () => new Date(Date.now() + DAY + 3 * 3_600_000).toISOString().slice(0, 10);
const row = (id) => prisma.shipment.findUnique({ where: { id } });
const shop = (n = 'c', data = {}) => prisma.customer.create({ data: { clerkId: `user_${n}`, shopName: `Shop ${n}`, email: `${n}@example.test`, ...data } });
const BOOK = { receiverName: 'R', destination: 'Karen', paymentMethod: 'COD' };

describe('time slots', () => {
  it('uses Nairobi hours and refuses the past and the far future', () => {
    const now = new Date('2026-06-10T10:30:00Z'); // 13:30 in Nairobi
    assert.deepEqual(slotWindow({ date: '2026-06-10', slot: 1 }, now), { from: new Date('2026-06-10T09:00:00Z'), to: new Date('2026-06-10T13:00:00Z') });
    assert.ok(slotWindow({ date: '2026-06-10', slot: 0 }, now).error);
    assert.ok(slotWindow({ date: '2026-08-10', slot: 0 }, now).error);
  });
  it('stores them with the booking, in a sensible order', async () => {
    const { as } = buildApp();
    const book = (extra) => as(SHOP).post('/api/portal/my-shipments').send({ ...BOOK, ...extra });
    const date = tomorrow();
    const { shipmentId } = (await book({ pickupSlot: { date, slot: 0 }, deliverSlot: { date, slot: 2 } })).body;
    assert.equal((await row(shipmentId)).deliverTo.toISOString(), new Date(`${date}T20:00:00+03:00`).toISOString());
    assert.equal((await book({ pickupSlot: { date, slot: 2 }, deliverSlot: { date, slot: 0 } })).body.code, 'SLOTS_REVERSED');
    assert.equal((await book({ deliverSlot: { date: '2020-01-01', slot: 0 } })).status, 400);
  });
});

describe('the receiver’s link', () => {
  const setup = async (data = {}, env = {}) => {
    const built = buildApp({ env });
    const s = await seedShipment(data);
    const key = receiverKey(built.config.DELIVERY_OTP_SECRET, s.id);
    const url = `/api/track/${s.trackingNumber}`;
    return { ...built, s, key, url, post: (what, body) => built.as().post(`${url}/${what}`).send({ key, ...body }) };
  };

  it('does nothing without the right key', async () => {
    const { as, url, s, key } = await setup();
    const other = await seedShipment();
    assert.equal((await as().get(`${url}/receiver?key=${key}`)).status, 200);
    for (const bad of ['', '?key=', '?key=AAAAAAAAAAAAAAAA']) assert.equal((await as().get(`${url}/receiver${bad}`)).status, 404);
    assert.equal((await as().get(`/api/track/${other.trackingNumber}/receiver?key=${key}`)).status, 404);
    assert.equal((await as().post(`${url}/pin`).send({ key: 'x', lat: -1.28, lng: 36.8 })).status, 404);
    // The public answer must not give the key away
    assert.ok(!JSON.stringify((await as().get(url)).body).includes(key));
    assert.equal((await row(s.id)).pinnedByReceiver, false);
  });

  it('pins the exact location and tells the rider, but only near the address', async () => {
    const d = await seedDriver();
    const { post, s, calls } = await setup({ driverId: d.id, status: 'In Transit', destLat: -1.28, destLng: 36.8, arrivedAt: new Date() });
    await prisma.pushToken.create({ data: { token: 'ExponentPushToken[p]', driverId: d.id } });
    assert.equal((await post('pin', { lat: -1.35, lng: 36.8 })).body.code, 'TOO_FAR');
    assert.equal((await post('pin', { lat: 51, lng: 0 })).body.code, 'OUTSIDE_SERVICE_AREA');
    assert.equal((await post('pin', { lat: -1.285, lng: 36.801 })).body.pinnedByReceiver, true);
    const now = await row(s.id);
    assert.deepEqual([now.destLat, now.arrivedAt], [-1.285, null]);
    await settle();
    assert.equal(calls.pushes[0].title, 'Exact location added');
    assert.ok(!JSON.stringify(calls.pushes).includes('1.285'));
  });

  it('sets the price once a missing point is known', async () => {
    const { post, s, as } = await setup({ pickupLat: -1.28, pickupLng: 36.8 });
    await as(ADMIN).put('/api/settings/pricing').send({ enabled: true, base: 300, includedKm: 5, perKm: 0, includedKg: 0, perKg: 0, minimum: 0, roundTo: 10 });
    await post('pin', { lat: -1.3, lng: 36.7 });
    assert.equal(Number((await row(s.id)).amountDue), 300);
  });

  it('sends a failed delivery out again at a new time, three times at most', async () => {
    const d = await seedDriver();
    const { post, s, as } = await setup({ driverId: d.id, status: 'In Transit', acceptedAt: new Date() });
    const when = { date: tomorrow(), slot: 1 };
    assert.equal((await post('retry', { when })).body.code, 'CANNOT_RETRY');
    await as(RIDER).put(`/api/shipments/${s.id}/secure`).send({ status: 'Failed', failureReason: 'Gate locked' });
    assert.equal((await post('retry', { when })).status, 200);
    let now = await row(s.id);
    assert.deepEqual([now.status, now.driverId, now.failureReason, now.retries], ['Warehouse', null, null, 1]);
    assert.ok(now.deliverFrom);
    for (let i = 0; i < 2; i++) {
      await as(ADMIN).put(`/api/shipments/${s.id}`).send({ status: 'Failed' });
      assert.equal((await post('retry', { when })).status, 200);
    }
    await as(ADMIN).put(`/api/shipments/${s.id}`).send({ status: 'Failed' });
    assert.equal((await post('retry', { when })).body.code, 'CANNOT_RETRY');
    now = await row(s.id);
    assert.equal(now.retries, 3);
  });

  it('goes back to pickup if the package was never collected', async () => {
    const { post, s } = await setup({ status: 'Failed', failedFrom: 'Pending' });
    await post('retry', { when: { date: tomorrow(), slot: 0 } });
    assert.equal((await row(s.id)).status, 'Pending');
  });

  it('takes one rating, after delivery', async () => {
    const { post, s, as } = await setup({ status: 'In Transit' });
    assert.equal((await post('rating', { stars: 5 })).body.code, 'CANNOT_RATE');
    const d = await seedDriver();
    await prisma.shipment.update({ where: { id: s.id }, data: { status: 'Delivered', deliveredAt: new Date(), driverId: d.id } });
    assert.equal((await post('rating', { stars: 6 })).status, 400);
    assert.equal((await post('rating', { stars: 4, comment: 'Kind' })).body.rating, 4);
    assert.equal((await post('rating', { stars: 1 })).status, 409);
    assert.deepEqual([(await as(RIDER).get('/api/drivers/earnings')).body.rating], [4]);
  });

  it('is texted at the useful moments', async () => {
    const d = await seedDriver();
    const { as, s, calls, key } = await setup({ driverId: d.id, receiverPhone: PHONE }, { AT_USERNAME: 'fp', AT_API_KEY: 'k', WEB_URL: 'https://fp.test' });
    const move = async (status, extra) => { await as(RIDER).put(`/api/shipments/${s.id}/secure`).send({ status, ...extra }); await settle(); };
    await move('Collected'); await move('In Transit'); await move('Failed', { failureReason: 'x' });
    assert.deepEqual(calls.sms.map((m) => /pin your exact|on its way|could not deliver/.exec(m.message)[0]), ['pin your exact', 'on its way', 'could not deliver']);
    for (const { message } of calls.sms) {
      assert.ok(message.includes(`&key=${key}`));
      assert.match(message, /^[\x20-\x7E]+$/);
    }
  });
});

describe('returns', () => {
  it('books the way back once, with the addresses swapped', async () => {
    const me = await shop();
    const { as } = buildApp();
    const s = await seedShipment({ customerId: me.id, status: 'Failed', failedFrom: 'In Transit', senderName: 'Kamau', senderPhone: '0700', pickupAddress: 'CBD', receiverName: 'Wanjiru', paymentMethod: 'Prepaid' });
    assert.equal((await as(OTHER).post(`/api/portal/my-shipments/${s.id}/return`)).status, 404);
    const { trackingNumber } = (await as(SHOP).post(`/api/portal/my-shipments/${s.id}/return`)).body;
    const back = await prisma.shipment.findUnique({ where: { trackingNumber } });
    assert.deepEqual([back.receiverName, back.destination, back.pickupAddress, back.status, back.paymentMethod, back.returnOfId], ['Kamau', 'CBD', 'Westlands', 'Warehouse', 'COD', s.id]);
    assert.equal((await as(ADMIN).post(`/api/shipments/${s.id}/return`)).body.code, 'ALREADY_RETURNED');
  });
  it('refuses packages that never left the sender', async () => {
    const { as } = buildApp();
    const s = await seedShipment({ status: 'Failed', failedFrom: 'Pending', pickupAddress: 'CBD' });
    assert.equal((await as(ADMIN).post(`/api/shipments/${s.id}/return`)).body.code, 'CANNOT_RETURN');
  });
});

describe('money collected for shops', () => {
  const ON = { env: { COLLECT_GOODS: 'true' } };
  const setup = async (extra = {}) => {
    const built = buildApp(ON);
    const me = await shop('c', { phone: PHONE });
    const d = await seedDriver();
    const s = await seedShipment({ customerId: me.id, driverId: d.id, status: 'In Transit', amountDue: 300, goodsAmount: 2000, paymentMethod: 'COD', ...extra });
    const prompt = () => built.as(RIDER).post('/api/drivers/initiate-payment').send({ shipmentId: s.id, phoneNumber: PHONE });
    const confirm = (id, amount, options) => built.as().post(`/api/mpesa/callback?secret=${CALLBACK_SECRET}`).send(callbackBody(id, { amount, ...options }));
    const sign = () => built.as(RIDER).post(`/api/shipments/${s.id}/signature`).send({ signature: PNG });
    return { ...built, me, s, prompt, confirm, sign };
  };

  it('is off until it is switched on', async () => {
    const { as } = buildApp();
    assert.equal((await as(SHOP).post('/api/portal/my-shipments').send({ ...BOOK, goodsAmount: 500 })).body.code, 'GOODS_OFF');
  });

  it('collects both amounts in one prompt, and only then allows the handover', async () => {
    const { prompt, confirm, sign, calls, s, as } = await setup();
    assert.equal((await sign()).body.code, 'GOODS_NOT_PAID');
    assert.equal((await as(RIDER).put(`/api/shipments/${s.id}/secure`).send({ status: 'Delivered' })).body.code, 'PROOF_REQUIRED');
    assert.equal(calls.uploads.length, 0);
    const { checkoutRequestId, amount } = (await prompt()).body;
    assert.equal(amount, 2300);
    await confirm(checkoutRequestId, 2300, { receipt: 'QGOODS' });
    const now = await row(s.id);
    assert.deepEqual([now.paymentStatus, Number(now.amountPaid), now.goodsStatus, now.goodsReceipt], ['Paid', 300, 'Paid', 'QGOODS']);
    assert.equal((await sign()).body.status, 'Delivered');
  });

  it('never asks the shop itself for the goods money', async () => {
    const { as, s, calls } = await setup();
    await as(SHOP).post('/api/mpesa/stkpush').send({ shipmentId: s.id, phoneNumber: PHONE });
    assert.equal(calls.stk[0].amount, 300);
    assert.equal((await row(s.id)).goodsStatus, 'None');
  });

  it('a cancelled prompt leaves both unpaid', async () => {
    const { prompt, confirm, s } = await setup();
    await confirm((await prompt()).body.checkoutRequestId, 0, { code: 1032 });
    const now = await row(s.id);
    assert.deepEqual([now.paymentStatus, now.goodsStatus], ['Failed', 'Failed']);
  });

  it('takes our price out of the goods money, and pays the shop the rest exactly once', async () => {
    const { prompt, confirm, sign, as, me, s } = await setup({ paymentMethod: 'Deduct' });
    assert.equal((await as(SHOP).post('/api/mpesa/stkpush').send({ shipmentId: s.id, phoneNumber: PHONE })).body.code, 'ALREADY_PAID');
    const { checkoutRequestId, amount } = (await prompt()).body;
    assert.equal(amount, 2000);
    await confirm(checkoutRequestId, 2000);
    assert.deepEqual((await as(ADMIN).get('/api/payouts/due')).body, []); // not delivered yet
    await sign();
    assert.equal((await row(s.id)).paymentStatus, 'Paid');
    const [due] = (await as(ADMIN).get('/api/payouts/due')).body;
    assert.deepEqual([due.id, due.amount, due.phone], [me.id, 1700, PHONE]);

    const pay = (shipmentIds) => as(ADMIN).post('/api/payouts').send({ customerId: me.id, shipmentIds, reference: 'QPAY1' });
    assert.equal((await pay([s.id, 'other'])).body.code, 'PAYOUT_CHANGED');
    const [a, b] = await Promise.all([pay([s.id]), pay([s.id])]);
    assert.deepEqual([a.status, b.status].sort(), [201, 409]);
    const payout = await prisma.payout.findMany();
    assert.deepEqual(payout.map((p) => [p.amount, p.fees, p.count]), [[1700, 300, 1]]);
    assert.deepEqual((await as(ADMIN).get('/api/payouts/due')).body, []);
    assert.equal((await as(ADMIN).delete(`/api/shipments/${s.id}`)).body.code, 'HAS_MONEY');
    const mine = (await as(SHOP).get('/api/portal/payouts')).body;
    assert.equal(mine.payouts[0].reference, 'QPAY1');
    assert.equal('createdBy' in mine.payouts[0], false);
  });

  it('keeps shops’ money out of our own income in reports', async () => {
    const { prompt, confirm, as } = await setup();
    await confirm((await prompt()).body.checkoutRequestId, 2300);
    await prisma.payment.updateMany({ data: { completedAt: new Date() } });
    await prisma.shipment.updateMany({ data: { goodsPaidAt: new Date() } });
    const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
    const { body } = await as(ADMIN).get(`/api/reports?from=${today}&to=${today}`);
    assert.deepEqual([body.collected, body.goodsCollected], [300, 2000]);
  });
});

describe('monthly accounts', () => {
  it('needs approval, respects the limit, then invoices each month once', async () => {
    const { as } = buildApp();
    const me = await shop();
    const book = () => as(SHOP).post('/api/portal/my-shipments').send({ ...BOOK, paymentMethod: 'Account' });
    assert.equal((await book()).body.code, 'NO_ACCOUNT');
    await as(ADMIN).put(`/api/customers/${me.id}`).send({ accountEnabled: true, accountLimit: 1000 });
    assert.equal((await book()).status, 201);
    const done = (amountDue, extra) => seedShipment({ customerId: me.id, paymentMethod: 'Account', status: 'Delivered', amountDue, deliveredAt: new Date('2026-05-31T20:00:00Z'), ...extra });
    await done(700); await done(600);
    await done(50, { deliveredAt: new Date('2026-05-31T21:30:00Z') }); // already June in Nairobi
    await done(null);
    assert.equal((await book()).body.code, 'ACCOUNT_LIMIT');

    const run = (month) => as(ADMIN).post('/api/invoices').send({ month });
    assert.deepEqual((await run('2026-05')).body, { created: 1, unpriced: 1 });
    assert.equal((await run('2026-05')).body.created, 0);
    assert.equal((await run('2099-01')).body.code, 'MONTH_NOT_OVER');
    const [invoice] = (await as(SHOP).get('/api/portal/invoices')).body;
    assert.deepEqual([invoice.number, invoice.total, invoice.count, invoice.status], ['INV-202605-0001', 1300, 2, 'Unpaid']);
    assert.equal((await as(SHOP).get(`/api/portal/invoices/${invoice.id}`)).body.shipments.length, 2);
    await shop('x');
    assert.equal((await as(OTHER).get(`/api/portal/invoices/${invoice.id}`)).status, 404);

    const paid = () => as(ADMIN).put(`/api/invoices/${invoice.id}/paid`).send({ reference: 'QX' });
    assert.equal((await paid()).status, 200);
    assert.equal((await paid()).status, 409);
    assert.equal(await prisma.shipment.count({ where: { invoiceId: invoice.id, paymentStatus: 'Paid' } }), 2);
    assert.equal((await book()).status, 201);
  });
  it('ends months at midnight in Nairobi', () => assert.equal(monthEnd('2026-12').toISOString(), '2026-12-31T21:00:00.000Z'));
});

describe('claims', () => {
  it('are limited to the declared value, one per shipment, and answered once', async () => {
    const me = await shop();
    const { as } = buildApp();
    const s = await seedShipment({ customerId: me.id, status: 'Delivered', declaredValue: 5000 });
    const claim = (amount, who = SHOP) => as(who).post('/api/portal/claims').send({ shipmentId: s.id, type: 'Damaged', amount, description: 'Broken screen' });
    assert.equal((await claim(6000)).body.code, 'ABOVE_VALUE');
    assert.equal((await claim(100, OTHER)).status, 404);
    const { id } = (await claim(4000)).body;
    assert.equal((await claim(100)).body.code, 'CLAIM_EXISTS');
    const answer = (body) => as(ADMIN).put(`/api/claims/${id}`).send(body);
    assert.equal((await answer({ status: 'Approved', reply: 'Sorry' })).status, 400);
    assert.equal((await answer({ status: 'Approved', approvedAmount: 3500, reply: 'Sorry' })).status, 200);
    assert.equal((await answer({ status: 'Rejected', reply: 'No' })).body.code, 'CLAIM_CLOSED');
    assert.equal((await as(SHOP).get('/api/portal/claims')).body[0].approvedAmount, 3500);
  });
});

describe('bulk booking and saved addresses', () => {
  it('books the good rows and explains the bad ones', async () => {
    const { as } = buildApp();
    const { body } = await as(SHOP).post('/api/portal/bulk').send({ shipments: [{ ...BOOK, reference: 'A1' }, { receiverName: '' }, { ...BOOK, paymentMethod: 'Account' }] });
    assert.ok(body.results[0].trackingNumber);
    assert.match(body.results[1].error, /receiverName/);
    assert.match(body.results[2].error, /monthly account/);
    assert.equal(await prisma.shipment.count(), 1);
    assert.equal((await as(ADMIN).get('/api/shipments?q=A1')).body.data.length, 1);
  });
  it('keeps each shop’s addresses to itself', async () => {
    const { as } = buildApp();
    const { id } = (await as(SHOP).post('/api/portal/addresses').send({ name: 'Wanjiru', address: 'Karen', lat: -1.3, lng: 36.7 })).body;
    assert.equal((await as(OTHER).get('/api/portal/addresses')).body.length, 0);
    await as(OTHER).delete(`/api/portal/addresses/${id}`);
    assert.equal((await as(SHOP).get('/api/portal/addresses')).body.length, 1);
  });
});

describe('shops’ own websites', () => {
  it('book and follow shipments with a key that is shown once', async () => {
    const { app, as } = buildApp({ env: { WEB_URL: 'https://fp.test' } });
    const { default: request } = await import('supertest');
    const made = (await as(SHOP).post('/api/portal/api-keys').send({ name: 'Shopify' })).body;
    assert.match(made.key, /^fpk_/);
    const listed = (await as(SHOP).get('/api/portal/api-keys')).body;
    assert.ok(!JSON.stringify(listed).includes(made.key));
    assert.ok(!JSON.stringify(await prisma.apiKey.findMany()).includes(made.key));

    const api = (method, path, key = made.key) => request(app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${key}`);
    const create = () => api('post', '/shipments').set('Idempotency-Key', 'order-1001').send({ ...BOOK, reference: '1001' });
    const first = await create();
    assert.equal(first.status, 201);
    assert.match(first.body.trackingUrl, /^https:\/\/fp\.test\/track\?number=FP/);
    assert.equal((await create()).body.trackingNumber, first.body.trackingNumber);
    assert.equal((await api('get', '/shipments?reference=1001')).body.data.length, 1);

    const foreign = await seedShipment();
    assert.equal((await api('get', `/shipments/${foreign.trackingNumber}`)).status, 404);
    assert.equal((await api('get', '/shipments', 'fpk_' + 'a'.repeat(32))).status, 401);
    // A key only opens this part of the API
    for (const path of ['/api/portal/account', '/api/shipments']) assert.equal((await request(app).get(path).set('Authorization', `Bearer ${made.key}`)).status, 401);
    await as(OTHER).delete(`/api/portal/api-keys/${made.id}`);
    assert.equal((await api('get', '/shipments')).status, 200);
    await as(SHOP).delete(`/api/portal/api-keys/${made.id}`);
    assert.equal((await api('get', '/shipments')).status, 401);
  });
});

describe('rider pay', () => {
  it('fixes the pay at delivery and adds it up by Nairobi week', async () => {
    const { as } = buildApp();
    const d = await seedDriver();
    await as(ADMIN).put('/api/settings/rider-pay').send({ enabled: true, perDelivery: 150 });
    const s = await seedShipment({ driverId: d.id, status: 'In Transit' });
    await as(RIDER).post(`/api/shipments/${s.id}/signature`).send({ signature: PNG });
    await as(ADMIN).put('/api/settings/rider-pay').send({ enabled: true, perDelivery: 999 });
    await seedShipment({ driverId: d.id, status: 'Delivered', riderPay: 100, deliveredAt: new Date(weekStart().getTime() - 1000) });
    const { body } = await as(RIDER).get('/api/drivers/earnings');
    assert.deepEqual(body.weeks.slice(0, 3).map((w) => [w.jobs, w.amount]), [[1, 150], [1, 100], [0, 0]]);
    assert.equal(body.weeks.length, 8);
    // Not shown to the customer
    const me = await shop();
    await prisma.shipment.update({ where: { id: s.id }, data: { customerId: me.id } });
    assert.equal('riderPay' in (await as(SHOP).get(`/api/shipments/${s.id}`)).body, false);
  });
  it('adds pay per km beyond the included distance, and stores the distance', async () => {
    let asked = 0;
    const { as } = buildApp({ geocoder: { route: async () => { asked++; return { distanceM: 9_400, durationS: 1, path: [], estimated: false }; } } });
    const d = await seedDriver();
    await as(ADMIN).put('/api/settings/rider-pay').send({ enabled: true, perDelivery: 100, includedKm: 3, perKm: 20 });
    const pins = { pickupLat: -1.28, pickupLng: 36.82, destLat: -1.26, destLng: 36.8 };
    const deliver = async (data) => {
      const s = await seedShipment({ driverId: d.id, status: 'In Transit', ...data });
      assert.equal((await as(RIDER).post(`/api/shipments/${s.id}/signature`).send({ signature: PNG })).body.status, 'Delivered');
      const { riderPay, riderKm } = await row(s.id);
      return [riderPay, riderKm];
    };
    assert.deepEqual(await deliver(pins), [228, 9.4]); // 100 + 6.4 x 20
    assert.deepEqual(await deliver({}), [100, null]); // not on the map
    assert.equal(asked, 1);
    assert.equal(payOf({ perDelivery: 100, includedKm: 3, perKm: 20 }, 2), 100);
  });
  it('still saves the delivery when the map fails, and reads rules saved before pay per km', async () => {
    const { as } = buildApp({ geocoder: { route: async () => { throw new Error('down'); } } });
    const d = await seedDriver();
    await prisma.setting.create({ data: { key: 'riderPay', value: { enabled: true, perDelivery: 150 } } });
    assert.deepEqual((await as(ADMIN).get('/api/settings/rider-pay')).body, { enabled: true, perDelivery: 150, includedKm: 0, perKm: 0 });
    await as(ADMIN).put('/api/settings/rider-pay').send({ enabled: true, perDelivery: 150, includedKm: 0, perKm: 10 });
    const s = await seedShipment({ driverId: d.id, status: 'In Transit', pickupLat: -1, pickupLng: 36, destLat: -1, destLng: 36.1 });
    await as(RIDER).post(`/api/shipments/${s.id}/signature`).send({ signature: PNG });
    assert.deepEqual([(await row(s.id)).status, (await row(s.id)).riderPay], ['Delivered', 150]);
  });
  it('starts weeks on Monday', () => {
    assert.equal(weekStart(0, new Date('2026-06-14T20:59:00Z')).toISOString(), '2026-06-07T21:00:00.000Z'); // Sunday night
    assert.equal(weekStart(0, new Date('2026-06-14T21:01:00Z')).toISOString(), '2026-06-14T21:00:00.000Z'); // Monday
  });
});

describe('Google Maps', () => {
  const make = (answers) => {
    const asked = [];
    const geo = createGeocoder({ GOOGLE_MAPS_API_KEY: 'g' }, async (url, init) => {
      asked.push({ url, init });
      return new Response(JSON.stringify(answers[new URL(url).host]));
    });
    return { geo, asked };
  };
  it('finds places in Kenya, without sending the key in the address', async () => {
    const at = (latitude, longitude) => ({ latitude, longitude });
    const { geo, asked } = make({ 'places.googleapis.com': { places: [
      { displayName: { text: 'Sarit Centre' }, formattedAddress: 'Karuna Rd, Nairobi', location: at(-1.26, 36.8) },
      { displayName: { text: 'Sarit' }, formattedAddress: 'India', location: at(20, 77) },
    ] } });
    assert.deepEqual(await geo.search('sarit'), [{ label: 'Sarit Centre, Karuna Rd, Nairobi', lat: -1.26, lng: 36.8 }]);
    assert.ok(!asked[0].url.includes('key='));
    assert.equal(asked[0].init.headers['X-Goog-Api-Key'], 'g');
  });
  it('keeps the exact point when naming it, and reads routes', async () => {
    const { geo } = make({
      'maps.googleapis.com': { status: 'OK', results: [{ types: ['plus_code'], formatted_address: 'PRQ8+4F' }, { types: ['route'], formatted_address: 'Ngong Rd' }] },
      'routes.googleapis.com': { routes: [{ duration: '754s', distanceMeters: 5200, polyline: { geoJsonLinestring: { coordinates: [[36.8, -1.2], [36.9, -1.3]] } } }] },
    });
    assert.deepEqual(await geo.reverse({ lat: -1.3, lng: 36.78 }), { label: 'Ngong Rd', lat: -1.3, lng: 36.78 });
    assert.deepEqual(await geo.route({ lat: -1.2, lng: 36.8 }, { lat: -1.3, lng: 36.9 }), { distanceM: 5200, durationS: 754, path: [[-1.2, 36.8], [-1.3, 36.9]], estimated: false });
  });
  it('reports a refused key instead of showing nothing', async () => {
    const { geo } = make({ 'maps.googleapis.com': { status: 'REQUEST_DENIED', error_message: 'bad key' } });
    await assert.rejects(geo.reverse({ lat: -1.3, lng: 36.78 }), { code: 'MAP_PROVIDER_UNAVAILABLE' });
  });
});

it('forgets the exact points of old, finished deliveries only', async () => {
  const pins = { destLat: -1, destLng: 36, pickupLat: -1, pickupLng: 36 };
  const old = await seedShipment({ ...pins, status: 'Delivered' });
  const open = await seedShipment({ ...pins, status: 'Warehouse' });
  await prisma.$executeRaw`UPDATE "Shipment" SET "updatedAt" = ${ago(31)}`;
  const recent = await seedShipment({ ...pins, status: 'Delivered' });
  assert.equal(await forgetPoints(prisma), 1);
  assert.deepEqual([(await row(old.id)).destLat, (await row(open.id)).destLat, (await row(recent.id)).destLat], [null, -1, -1]);
});
