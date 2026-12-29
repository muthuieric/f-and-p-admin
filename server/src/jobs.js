import { logger } from './lib/logger.js';
import { utc } from './lib/sql.js';
import { purgeIdempotencyKeys } from './middleware/idempotency.js';

const PURGE_BATCH = 10_000;

/** Rider positions are personal data, so they are kept only as long as they are useful. */
export async function purgeLocations(prisma, days) {
  const cutoff = new Date(Date.now() - days * 86_400_000);
  for (let total = 0; ; ) {
    // In batches, so a big first clean-up doesn't lock the table
    const n = await prisma.$executeRaw`DELETE FROM "Location" WHERE "id" IN (SELECT "id" FROM "Location" WHERE "createdAt" < ${utc(cutoff)} LIMIT ${PURGE_BATCH})`;
    total += n;
    if (n < PURGE_BATCH) return total;
  }
}

/**
 * Forgets exact points of finished deliveries. They show where people live, and
 * Google's terms allow its coordinates to be kept for 30 days at most.
 */
export const forgetPoints = (prisma, days = 30) =>
  prisma.$executeRaw`UPDATE "Shipment" SET "pickupLat" = NULL, "pickupLng" = NULL, "destLat" = NULL, "destLng" = NULL, "anchorLat" = NULL, "anchorLng" = NULL
    WHERE "status" IN ('Delivered', 'Failed') AND "updatedAt" < ${utc(new Date(Date.now() - days * 86_400_000))} AND ("destLat" IS NOT NULL OR "pickupLat" IS NOT NULL)`;

/** The same limit for saved addresses, which otherwise keep their point. The text stays. */
export const forgetGooglePoints = (prisma, days = 30) =>
  prisma.savedAddress.updateMany({ where: { createdAt: { lt: new Date(Date.now() - days * 86_400_000) }, lat: { not: null } }, data: { lat: null, lng: null } });

/** Starts the background work. Returns a function that stops it. */
export function startJobs({ prisma, config, payments }) {
  const every = (ms, name, run) => {
    let busy = false;
    return setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        await run();
      } catch (error) {
        logger.error(`${name} failed`, { error });
      } finally {
        busy = false;
      }
    }, ms);
  };
  const timers = [
    every(60_000, 'payment check', () => payments.checkUnanswered()),
    every(3_600_000, 'idempotency purge', () => purgeIdempotencyKeys(prisma)),
    every(3_600_000, 'two-step purge', () => prisma.twoStepSession.deleteMany({ where: { expiresAt: { lt: new Date() } } })),
    every(6 * 3_600_000, 'location purge', async () => {
      const deleted = await purgeLocations(prisma, config.LOCATION_RETENTION_DAYS);
      await forgetPoints(prisma);
      if (config.GOOGLE_MAPS_API_KEY) await forgetGooglePoints(prisma);
      if (deleted) logger.info('old positions deleted', { deleted });
    }),
  ];
  return () => timers.forEach(clearInterval);
}
