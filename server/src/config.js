import { z } from 'zod';

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');
const list = z.string().transform((v) => v.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean));
// Hosting dashboards often save blank values, so treat '' as "not set"
const blankToUndefined = (env) => Object.fromEntries(Object.entries(env).filter(([, v]) => v !== ''));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  CLERK_SECRET_KEY: z.string().min(1),

  CORS_ORIGINS: list.optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),

  MPESA_ENV: z.enum(['sandbox', 'production']).default('sandbox'),
  MPESA_CONSUMER_KEY: z.string().optional(),
  MPESA_CONSUMER_SECRET: z.string().optional(),
  MPESA_PASSKEY: z.string().optional(),
  MPESA_SHORTCODE: z.string().optional(),
  MPESA_CALLBACK_URL: z.string().optional(),
  MPESA_CALLBACK_SECRET: z.string().optional(),
  MPESA_ENFORCE_IP: bool.optional(),
  DEFAULT_SHIPMENT_AMOUNT: z.coerce.number().int().positive().optional(),

  DELIVERY_OTP_SECRET: z.string().min(16).optional(),
  GEOFENCE_RADIUS_M: z.coerce.number().positive().default(150),

  // Texts to the receiver, through Africa's Talking
  AT_USERNAME: z.string().optional(),
  AT_API_KEY: z.string().optional(),
  AT_SENDER_ID: z.string().optional(),
  WEB_URL: z.string().url().transform((v) => v.replace(/\/$/, '')).optional(),

  // Also ask the receiver to pin their location once the package is collected. One more text per delivery.
  SMS_ASK_LOCATION: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),

  // Holding other people's money can need a licence, so this is off until you turn it on
  COLLECT_GOODS: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),

  GOOGLE_MAPS_API_KEY: z.string().optional(),

  // Map searches and prices one customer may ask for in a day. Each one can cost money.
  MAP_LOOKUPS_PER_DAY: z.coerce.number().int().positive().default(500),
  // Driver app 1.0 marks a job delivered before it sends proof. Newer versions don't.
  ALLOW_OLD_DRIVER_APP: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),

  // Admins also enter a code from an authenticator app
  ADMIN_TWO_STEP: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),
  TWO_STEP_SECRET: z.string().min(16).optional(),

  LATE_AFTER_HOURS: z.coerce.number().int().positive().max(1000).default(24),
  LOCATION_RETENTION_DAYS: z.coerce.number().int().min(1).default(90),
  SENTRY_DSN: z.string().url().optional(),

  MAPBOX_TOKEN: z.string().optional(),
  PHOTON_URL: z.string().url().default('https://photon.komoot.io'),
  OSRM_URL: z.string().url().default('https://router.project-osrm.org'),
});

export function loadConfig(env = process.env) {
  const parsed = schema.safeParse(blankToUndefined(env));
  if (!parsed.success) {
    // Names and reasons only. Never print values: they are secrets.
    const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n${problems.join('\n')}`);
  }
  const c = parsed.data;
  const production = c.NODE_ENV === 'production';

  const missing = [];
  if (production && !c.CORS_ORIGINS?.length) missing.push('CORS_ORIGINS (e.g. https://admin.example.com)');
  if (c.MPESA_ENV === 'production') {
    for (const k of ['MPESA_CONSUMER_KEY', 'MPESA_CONSUMER_SECRET', 'MPESA_PASSKEY', 'MPESA_SHORTCODE', 'MPESA_CALLBACK_URL', 'MPESA_CALLBACK_SECRET']) {
      if (!c[k]) missing.push(k);
    }
  }
  const twoStepSecret = c.TWO_STEP_SECRET ?? c.DELIVERY_OTP_SECRET;
  if (c.ADMIN_TWO_STEP && !twoStepSecret) missing.push('TWO_STEP_SECRET (a long random string, or ADMIN_TWO_STEP=false on your own computer)');
  if (missing.length) throw new Error(`Missing required environment variables:\n  - ${missing.join('\n  - ')}`);

  return Object.freeze({
    ...c,
    production,
    TWO_STEP_SECRET: twoStepSecret,
    CORS_ORIGINS: c.CORS_ORIGINS ?? ['http://localhost:3000', 'http://127.0.0.1:3000'],
    MPESA_ENFORCE_IP: c.MPESA_ENFORCE_IP ?? c.MPESA_ENV === 'production',
  });
}
