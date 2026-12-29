import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { buildApp, migrate, prisma, reset, seedDriver, seedShipment } from './helpers.js';

before(migrate);
beforeEach(reset);
after(() => prisma.$disconnect());

const ADMIN_ROUTES = [
  ['get', '/api/shipments'], ['get', '/api/shipments/list-all'], ['post', '/api/shipments'], ['put', '/api/shipments/x'], ['delete', '/api/shipments/x'],
  ['get', '/api/drivers/list-all'], ['get', '/api/drivers/options'], ['post', '/api/drivers'], ['put', '/api/drivers/x'], ['delete', '/api/drivers/x'],
  ['get', '/api/vehicles'], ['post', '/api/vehicles'], ['put', '/api/vehicles/x'], ['delete', '/api/vehicles/x'],
  ['get', '/api/routes'], ['post', '/api/routes'], ['put', '/api/routes/x'], ['delete', '/api/routes/x'],
  ['get', '/api/dashboard/stats'], ['get', '/api/payments'], ['get', '/api/audit'], ['get', '/api/locations/latest'],
  ['get', '/api/reports'], ['get', '/api/reports/shipments.csv'], ['get', '/api/settings/pricing'], ['put', '/api/settings/pricing'],
  ['get', '/api/settings/rider-pay'], ['put', '/api/settings/rider-pay'], ['get', '/api/customers'], ['put', '/api/customers/x'],
  ['get', '/api/payouts'], ['get', '/api/payouts/due'], ['post', '/api/payouts'], ['get', '/api/invoices'], ['post', '/api/invoices'], ['get', '/api/invoices/x'], ['put', '/api/invoices/x/paid'],
  ['get', '/api/claims'], ['put', '/api/claims/x'], ['post', '/api/shipments/x/return'],
  ['post', '/api/shipments/assign'], ['get', '/api/shipments/x/suggested-drivers'],
  ['post', '/api/users/set-role'], ['post', '/api/users/remove-role'],
];
const RIDER_ROUTES = [
  ['get', '/api/drivers'], ['get', '/api/drivers/tasks'], ['post', '/api/drivers/initiate-payment'], ['post', '/api/locations'], ['post', '/api/locations/batch'],
  ['post', '/api/shipments/x/accept'], ['put', '/api/shipments/x/secure'], ['post', '/api/shipments/x/signature'], ['post', '/api/shipments/x/photo'], ['post', '/api/drivers/push-token'], ['delete', '/api/drivers/push-token'], ['get', '/api/drivers/earnings'], ['post', '/api/shipments/x/verify-code'],
];
const SIGNED_IN = [
  ['get', '/api/shipments/x'], ['get', '/api/portal/my-shipments'], ['post', '/api/portal/my-shipments'], ['get', '/api/portal/status/x'], ['post', '/api/portal/quote'], ['post', '/api/portal/bulk'], ['post', '/api/portal/my-shipments/x/return'],
  ['get', '/api/portal/account'], ['put', '/api/portal/account'], ['get', '/api/portal/addresses'], ['post', '/api/portal/addresses'], ['delete', '/api/portal/addresses/x'],
  ['get', '/api/portal/invoices'], ['get', '/api/portal/invoices/x'], ['get', '/api/portal/payouts'], ['get', '/api/portal/claims'], ['post', '/api/portal/claims'],
  ['get', '/api/portal/api-keys'], ['post', '/api/portal/api-keys'], ['delete', '/api/portal/api-keys/x'],
  ['get', '/api/v1/shipments'], ['post', '/api/v1/shipments'], ['get', '/api/v1/shipments/x'], ['post', '/api/v1/quote'],
  ['post', '/api/mpesa/stkpush'], ['get', '/api/geo/search?q=abc'], ['get', '/api/geo/reverse'], ['get', '/api/geo/route'],
];

describe('auth guards', () => {
  it('rejects anonymous callers on every non-public endpoint', async () => {
    const { as } = buildApp();
    for (const [method, path] of [...ADMIN_ROUTES, ...RIDER_ROUTES, ...SIGNED_IN]) {
      const res = await as()[method](path);
      assert.equal(res.status, 401, `${method} ${path}`);
      assert.equal(res.body.code, 'UNAUTHENTICATED');
    }
  });

  it('keeps customers and drivers out of dispatch endpoints', async () => {
    const { as } = buildApp();
    for (const role of ['customer:user_c', 'driver:user_d1']) {
      for (const [method, path] of ADMIN_ROUTES) assert.equal((await as(role)[method](path)).status, 403, `${role} ${method} ${path}`);
    }
  });

  it('keeps customers and admins out of rider endpoints', async () => {
    const { as } = buildApp();
    for (const role of ['customer:user_c', 'admin:user_a']) {
      for (const [method, path] of RIDER_ROUTES) assert.equal((await as(role)[method](path)).status, 403, `${role} ${method} ${path}`);
    }
    assert.equal(await prisma.driver.count(), 0, 'visiting a rider endpoint must not create a driver');
  });

  it("hides other people's shipments", async () => {
    const { as } = buildApp();
    const [d1] = [await seedDriver(1), await seedDriver(2)];
    const owner = await prisma.customer.create({ data: { clerkId: 'user_c1', shopName: 'C', email: 'c1@example.test' } });
    const s = await seedShipment({ driverId: d1.id, customerId: owner.id, status: 'In Transit' });
    assert.equal((await as('driver:user_d1').get(`/api/shipments/${s.id}`)).status, 200);
    assert.equal((await as('driver:user_d2').get(`/api/shipments/${s.id}`)).status, 404);
    assert.equal((await as('customer:user_c1').get(`/api/portal/status/${s.id}`)).status, 200);
    assert.equal((await as('customer:user_c2').get(`/api/portal/status/${s.id}`)).status, 404);
    assert.equal((await as('customer:user_c2').post('/api/mpesa/stkpush').send({ shipmentId: s.id, phoneNumber: '0712345678' })).status, 404);
    assert.equal((await as('driver:user_d2').put(`/api/shipments/${s.id}/secure`).send({ status: 'Delivered' })).status, 404);
  });

  it('only claims placeholder driver records by email', async () => {
    const { as } = buildApp();
    await seedDriver(9, { clerkId: 'manual_1', email: 'user_new@example.test' });
    assert.equal((await as('driver:user_new').get('/api/drivers')).status, 200);
    assert.equal((await prisma.driver.findUnique({ where: { email: 'user_new@example.test' } })).clerkId, 'user_new');
    await seedDriver(8, { clerkId: 'user_other', email: 'user_thief@example.test' });
    assert.equal((await as('driver:user_thief').get('/api/drivers')).body.code, 'DRIVER_LINKED');
  });

  it('stops admins changing their own role', async () => {
    const { as, calls } = buildApp();
    assert.equal((await as('admin:user_a').post('/api/users/set-role').send({ id: 'user_a', role: 'customer' })).body.code, 'OWN_ROLE');
    assert.equal((await as('admin:user_a').post('/api/users/set-role').send({ id: 'user_b', role: 'driver' })).status, 200);
    assert.deepEqual(calls.roles, [{ id: 'user_b', role: 'driver' }]);
    assert.equal(await prisma.driver.count({ where: { clerkId: 'user_b' } }), 1);
  });
});
