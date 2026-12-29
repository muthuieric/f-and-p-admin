import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import request from 'supertest';

// Tests erase tables, so they only ever run against a local database. This does
// not read .env, which may point at the live one.
const url = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:test@127.0.0.1:55432/fp_test';
if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
  throw new Error('TEST_DATABASE_URL must be a local database: the tests delete all data in it.');
}
process.env.DATABASE_URL = url;
process.env.LOG_LEVEL ??= 'silent';

export function migrate() {
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { env: process.env, stdio: 'pipe' });
}

const { PrismaClient } = await import('@prisma/client');
const { createApp } = await import('../src/app.js');
const { loadConfig } = await import('../src/config.js');

export const prisma = new PrismaClient({ datasourceUrl: url });
export const CALLBACK_SECRET = 'callback-secret';

export async function reset() {
  await prisma.$executeRawUnsafe('TRUNCATE "Payment","AuditLog","IdempotencyKey","Location","Vehicle","Shipment","Driver","Customer","Route","Setting","Payout","Invoice","Claim","ApiKey","SavedAddress","TwoStep","TwoStepSession" CASCADE');
}

/** Tokens look like "admin:user_a", or "admin:user_a:session", so tests need no Clerk account. */
export function buildApp({ env = {}, ...overrides } = {}) {
  const calls = { stk: [], emails: [], uploads: [], roles: [], pushes: [], sms: [], photos: [] };
  const config = loadConfig({
    NODE_ENV: 'test', DATABASE_URL: url, CLERK_SECRET_KEY: 'test',
    MPESA_CALLBACK_SECRET: CALLBACK_SECRET, MPESA_CALLBACK_URL: 'https://example.test/cb',
    DELIVERY_OTP_SECRET: 'a-test-secret-of-enough-length', ADMIN_TWO_STEP: 'false', ...env,
  });
  const { app, payments, attachRealtime } = createApp({
    prisma,
    config,
    overrides: {
      authenticateToken: async (token) => {
        const [role, userId, sessionId = `sess_${userId}`] = String(token ?? '').split(':');
        return userId ? { role, userId, sessionId } : null;
      },
      users: {
        get: async (id) => ({ firstName: 'Test', lastName: id, primaryEmailAddressId: 'e', emailAddresses: [{ id: 'e', emailAddress: `${id}@example.test`, verification: { status: 'verified' } }], phoneNumbers: [] }),
        setRole: async (id, role) => calls.roles.push({ id, role }),
      },
      mpesa: { stkPush: async (args) => { calls.stk.push(args); return { CheckoutRequestID: `ws_${calls.stk.length}_${Date.now()}`, ResponseCode: '0' }; }, stkQuery: async () => null },
      uploadSignature: async (_file, tracking) => { calls.uploads.push(tracking); return `https://img.test/${tracking}.png`; },
      uploadPhoto: async (_file, tracking) => { calls.photos.push(tracking); return `https://img.test/${tracking}.jpg`; },
      sendSms: async (to, message) => { calls.sms.push({ to, message }); },
      sendPush: async (messages) => { calls.pushes.push(...messages); return []; },
      notify: async (...args) => { calls.emails.push(args); },
      geocoder: { search: async () => [], route: async () => ({ distanceM: 1000, durationS: 300, path: [], estimated: false }) },
      ...overrides,
    },
  });
  const as = (token) => {
    const send = (method) => (path) => {
      const r = request(app)[method](path);
      return token ? r.set('Authorization', `Bearer ${token}`) : r;
    };
    return { get: send('get'), post: send('post'), put: send('put'), delete: send('delete') };
  };
  return { app, payments, attachRealtime, calls, config, as, server: () => createServer(app) };
}

export const seedDriver = (n = 1, data = {}) =>
  prisma.driver.create({ data: { clerkId: `user_d${n}`, name: `Driver ${n}`, phone: '0700000000', email: `d${n}@example.test`, ...data } });

let counter = 0;
export const seedShipment = (data = {}) =>
  prisma.shipment.create({ data: { trackingNumber: `FPTEST${String(++counter).padStart(4, '0')}`, sender: 'Shop', receiverName: 'Receiver', destination: 'Westlands', ...data } });

export const callbackBody = (id, { code = 0, amount = 1, receipt = 'QAB123' } = {}) => ({
  Body: { stkCallback: {
    CheckoutRequestID: id, ResultCode: code, ResultDesc: code ? 'Request cancelled by user' : 'OK',
    ...(code === 0 && { CallbackMetadata: { Item: [
      { Name: 'Amount', Value: amount }, { Name: 'MpesaReceiptNumber', Value: receipt }, { Name: 'Balance' },
      { Name: 'TransactionDate', Value: 20251209143000 }, { Name: 'PhoneNumber', Value: 254712345678 },
    ] } }),
  } },
});
