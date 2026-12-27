import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { CALLBACK_SECRET, buildApp, callbackBody, migrate, prisma, reset, seedDriver, seedShipment } from './helpers.js';
import { normalizeKenyanPhone } from '../src/lib/phone.js';
import { parseMpesaDate } from '../src/services/mpesaService.js';

before(migrate);
beforeEach(reset);
after(() => prisma.$disconnect());

const CB = `/api/mpesa/callback?secret=${CALLBACK_SECRET}`;
const shipmentRow = (id) => prisma.shipment.findUnique({ where: { id } });

async function setup(env) {
  const ctx = buildApp({ env });
  const driver = await seedDriver(1);
  const shipment = await seedShipment({ driverId: driver.id, amountDue: 350, status: 'In Transit' });
  const pay = (phoneNumber = '0712345678', key) => {
    const r = ctx.as('driver:user_d1').post('/api/drivers/initiate-payment');
    if (key) r.set('Idempotency-Key', key);
    return r.send({ shipmentId: shipment.id, phoneNumber, amount: 1 });
  };
  return { ...ctx, shipment, pay };
}

describe('payments', () => {
  it('charges the server-side price, not the amount the client sends', async () => {
    const { pay, calls } = await setup();
    const res = await pay();
    assert.equal(res.status, 200);
    assert.equal(calls.stk[0].amount, 350);
    assert.equal(calls.stk[0].phoneNumber, '254712345678');
  });

  it('sends one prompt for simultaneous or repeated requests', async () => {
    const { pay, calls } = await setup();
    await Promise.all([pay(), pay(), pay()]);
    const again = await pay();
    assert.equal(calls.stk.length, 1);
    assert.equal(again.body.reused, true);
  });

  it('replays responses for a repeated Idempotency-Key', async () => {
    const { pay, calls } = await setup();
    const a = await pay(undefined, 'key-12345678');
    const b = await pay(undefined, 'key-12345678');
    assert.equal(b.headers['idempotency-replayed'], 'true');
    assert.deepEqual(a.body, b.body);
    assert.equal(calls.stk.length, 1);
    assert.equal((await pay('0799999999', 'key-12345678')).body.code, 'IDEMPOTENCY_KEY_REUSED');
  });

  it('creates one shipment when a create request is retried', async () => {
    const { as } = buildApp();
    const send = () => as('admin:user_a').post('/api/shipments').set('Idempotency-Key', 'create-0001').send({ sender: 'A', receiverName: 'B', destination: 'C' });
    const [a, b] = [await send(), await send()];
    assert.equal(a.body.id, b.body.id);
    assert.equal(await prisma.shipment.count(), 1);
  });

  it('refuses to guess a price in production', async () => {
    const { as } = buildApp({ env: { MPESA_ENV: 'production', MPESA_CONSUMER_KEY: 'k', MPESA_CONSUMER_SECRET: 's', MPESA_PASSKEY: 'p', MPESA_SHORTCODE: '1' } });
    const res = await as('customer:user_c').post('/api/portal/my-shipments').send({ receiverName: 'B', destination: 'C', mpesaNumber: '0712345678' });
    assert.equal(res.status, 201);
    assert.match(res.body.paymentError, /price/i);
  });
});

describe('M-Pesa callback', () => {
  it('rejects a wrong or missing secret', async () => {
    const { as, pay, shipment } = await setup();
    const { body } = await pay();
    for (const path of ['/api/mpesa/callback', '/api/mpesa/callback?secret=nope']) {
      assert.equal((await as().post(path).send(callbackBody(body.checkoutRequestId, { amount: 350 }))).status, 403);
    }
    assert.equal((await shipmentRow(shipment.id)).paymentStatus, 'Pending');
  });

  it('rejects every callback when no secret is configured', async () => {
    const { as } = buildApp({ env: { MPESA_CALLBACK_SECRET: '' } });
    assert.equal((await as().post('/api/mpesa/callback').send(callbackBody('x'))).status, 403);
  });

  it('enforces Safaricom IPs, and cannot be fooled with X-Forwarded-For', async () => {
    const { as } = buildApp({ env: { MPESA_ENFORCE_IP: 'true' } });
    const send = (xff) => as().post(CB).set('X-Forwarded-For', xff).send(callbackBody('x'));
    assert.equal((await send('196.201.214.200')).status, 200);
    assert.equal((await send('196.201.214.200, 6.6.6.6')).status, 403);
  });

  it('applies a success exactly once', async () => {
    const { as, pay, shipment } = await setup();
    const { body } = await pay();
    const send = () => as().post(CB).send(callbackBody(body.checkoutRequestId, { amount: 350 }));
    const results = await Promise.all([send(), send(), send()]);
    assert.ok(results.every((r) => r.status === 200));
    const row = await shipmentRow(shipment.id);
    assert.equal(row.paymentStatus, 'Paid');
    assert.equal(row.mpesaReceipt, 'QAB123');
    assert.equal(row.paidAt.toISOString(), '2025-12-09T11:30:00.000Z');
    assert.equal(await prisma.auditLog.count({ where: { action: 'payment.paid' } }), 1);
  });

  it('never lets a late failure undo a payment', async () => {
    const { as, pay, shipment } = await setup();
    const { body } = await pay();
    await as().post(CB).send(callbackBody(body.checkoutRequestId, { amount: 350 }));
    await as().post(CB).send(callbackBody(body.checkoutRequestId, { code: 1032 }));
    assert.equal((await shipmentRow(shipment.id)).paymentStatus, 'Paid');
  });

  it('accepts a late success from an earlier prompt after a retry', async () => {
    const { as, pay, shipment } = await setup();
    const first = (await pay()).body.checkoutRequestId;
    await as().post(CB).send(callbackBody(first, { code: 1032 }));
    const second = (await pay()).body.checkoutRequestId;
    assert.notEqual(first, second);
    await as().post(CB).send(callbackBody(first, { amount: 350, receipt: 'LATE1' }));
    const row = await shipmentRow(shipment.id);
    assert.equal(row.paymentStatus, 'Paid');
    assert.equal(row.mpesaReceipt, 'LATE1');
  });

  it('flags an underpayment and records unmatched money', async () => {
    const { as, pay, shipment } = await setup();
    const { body } = await pay();
    await as().post(CB).send(callbackBody(body.checkoutRequestId, { amount: 5 }));
    assert.notEqual((await shipmentRow(shipment.id)).paymentStatus, 'Paid');
    assert.equal((await prisma.payment.findFirst()).status, 'Mismatch');
    await as().post(CB).send(callbackBody('unknown-id', { amount: 99 }));
    assert.equal(await prisma.auditLog.count({ where: { action: 'payment.unmatched_callback' } }), 1);
  });
});

describe('payment helpers', () => {
  it('normalises Kenyan numbers', () => {
    for (const ok of ['0712345678', '+254 712 345 678', '254712345678', '712345678']) assert.equal(normalizeKenyanPhone(ok), '254712345678');
    assert.equal(normalizeKenyanPhone('0112345678'), '254112345678');
    for (const bad of ['', null, '12345', '0812345678', '07123456789']) assert.equal(normalizeKenyanPhone(bad), null);
  });
  it('reads Daraja timestamps as Nairobi time', () => {
    assert.equal(parseMpesaDate(20251209000500).toISOString(), '2025-12-08T21:05:00.000Z');
  });
});
