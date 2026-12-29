import { clerkClient } from '@clerk/express';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { signProofLinks, uploadPhoto, uploadSignature as uploadToImageKit } from './imagekit.js';
import { badRequest } from './lib/errors.js';
import { TtlCache } from './lib/cache.js';
import { createClerkAuthenticator, createRequireRole } from './middleware/auth.js';
import { cacheHeaders, requestContext } from './middleware/context.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { createIdempotency } from './middleware/idempotency.js';
import { createLimiters } from './middleware/rateLimit.js';
import { createRealtime } from './realtime.js';
import { reportsRouter, settingsRouter } from './routes/admin.js';
import { financeRouter, publicApiRouter, shopRouter } from './routes/business.js';
import { dashboardRouter } from './routes/dashboard.js';
import { driversRouter } from './routes/drivers.js';
import { geoRouter } from './routes/geo.js';
import { locationsRouter } from './routes/locations.js';
import { mpesaRouter } from './routes/mpesa.js';
import { portalRouter } from './routes/portal.js';
import { auditRouter, paymentsRouter } from './routes/records.js';
import { routesRouter } from './routes/routes.js';
import { shipmentsRouter } from './routes/shipments.js';
import { trackRouter } from './routes/track.js';
import { twoStepRouter } from './routes/twoStep.js';
import { usersRouter } from './routes/users.js';
import { vehiclesRouter } from './routes/vehicles.js';
import { createApiKeyService } from './services/apiKeys.js';
import { createBookingService } from './services/booking.js';
import { createCustomerService } from './services/customers.js';
import { createDispatchService } from './services/dispatch.js';
import { createDriverService } from './services/drivers.js';
import { createFinanceService } from './services/finance.js';
import { createGeocoder } from './services/geocoding.js';
import { createExpoSender, createJobAlerts } from './services/jobAlerts.js';
import { createLocationService } from './services/locations.js';
import { createMpesaClient } from './services/mpesaService.js';
import { createPaymentService } from './services/payments.js';
import { createPricingService } from './services/pricing.js';
import { createReceiverService } from './services/receiver.js';
import { createRiderPayService } from './services/riderPay.js';
import { createShipmentService } from './services/shipments.js';
import { createReceiverSms, createSmsSender } from './services/sms.js';
import { createTwoStepService } from './services/twoStep.js';

// Postgres can't store this character, and would answer with a server error
const noNulls = (_key, value) => {
  if (typeof value === 'string' && value.includes('\0')) throw new SyntaxError('null character');
  return value;
};

const clerkUsers = {
  get: (id) => clerkClient.users.getUser(id),
  setRole: (id, role) => clerkClient.users.updateUserMetadata(id, { publicMetadata: { role } }),
};

/** Everything that talks to the outside world can be replaced through `overrides`. */
export function createApp({ prisma, config, overrides = {} }) {
  const cache = new TtlCache();
  const realtime = createRealtime();
  const authenticateToken = overrides.authenticateToken ?? createClerkAuthenticator(config.CLERK_SECRET_KEY, config.production ? config.CORS_ORIGINS : undefined);
  const users = overrides.users ?? clerkUsers;
  const twoStep = createTwoStepService({ prisma, config, realtime });
  const base = {
    prisma, config, cache, realtime, users, twoStep,
    requireRole: createRequireRole(authenticateToken, twoStep),
    idempotent: createIdempotency(prisma),
    limiters: createLimiters(config),
    geocoder: overrides.geocoder ?? createGeocoder(config),
    mpesa: overrides.mpesa ?? createMpesaClient(config),
    uploadSignature: overrides.uploadSignature ?? uploadToImageKit,
    uploadPhoto: overrides.uploadPhoto ?? uploadPhoto,
  };
  const alerts = createJobAlerts({ prisma, sendPush: overrides.sendPush ?? createExpoSender() });
  const sms = createReceiverSms({ config, sendSms: overrides.sendSms ?? createSmsSender(config) });
  const pricing = createPricingService(base);
  const riderPay = createRiderPayService({ ...base, pricing });
  const shipments = createShipmentService({ ...base, alerts, sms, pricing, riderPay, notify: overrides.notify });
  const deps = {
    ...base,
    alerts,
    pricing,
    riderPay,
    shipments,
    apiKeys: createApiKeyService(base),
    booking: createBookingService({ ...base, shipments, pricing }),
    finance: createFinanceService(base),
    receiver: createReceiverService({ ...base, shipments, alerts, pricing }),
    dispatch: createDispatchService({ prisma, shipments }),
    drivers: createDriverService({ prisma, getUser: users.get }),
    customers: createCustomerService({ prisma, getUser: users.get }),
    locations: createLocationService(base),
    payments: createPaymentService(base),
  };

  const app = express();
  app.set('trust proxy', config.TRUST_PROXY);
  app.disable('x-powered-by');
  // Proof files are private: every answer carries links that work for an hour or two
  app.set('json replacer', signProofLinks);
  app.use(requestContext);
  app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } }, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({
    origin: config.CORS_ORIGINS,
    allowedHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key', 'X-Correlation-Id'],
    exposedHeaders: ['X-Correlation-Id', 'Idempotency-Replayed', 'Retry-After'],
    maxAge: 600,
  }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use(base.limiters.global);

  // Signatures and photos are parsed by their own route, with a larger limit, after the sign-in check
  const json = express.json({ limit: '100kb', reviver: noNulls });
  app.use((req, _res, next) => next(/%00/i.test(req.originalUrl) ? badRequest('INVALID_CHARACTER', 'The address contains a character that is not allowed.') : undefined));
  app.use((req, res, next) => (/^\/api\/shipments\/[^/]+\/(signature|photo)\/?$/i.test(req.path) ? next() : json(req, res, next)));
  app.use(cacheHeaders);

  app.use('/api/shipments', shipmentsRouter(deps));
  app.use('/api/drivers', driversRouter(deps));
  app.use('/api/vehicles', vehiclesRouter(deps));
  app.use('/api/routes', routesRouter(deps));
  app.use('/api/dashboard', dashboardRouter(deps));
  app.use('/api/track', trackRouter(deps));
  app.use('/api/locations', locationsRouter(deps));
  app.use('/api/geo', geoRouter(deps));
  app.use('/api/two-step', twoStepRouter(deps));
  app.use('/api/users', usersRouter(deps));
  app.use('/api/portal', portalRouter(deps));
  app.use('/api/portal', shopRouter(deps));
  app.use('/api/v1', publicApiRouter(deps));
  app.use('/api/mpesa', mpesaRouter(deps));
  app.use('/api/payments', paymentsRouter(deps));
  app.use('/api/audit', auditRouter(deps));
  app.use('/api/reports', reportsRouter(deps));
  app.use('/api/settings', settingsRouter(deps));
  app.use('/api', financeRouter(deps));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, payments: deps.payments, attachRealtime: (server) => realtime.attach(server, { config, authenticateToken, ...deps }) };
}
