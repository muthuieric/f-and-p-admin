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
    every(6 * 3_600_000, 'location purge', async () => {
      const deleted = await purgeLocations(prisma, config.LOCATION_RETENTION_DAYS);
      if (deleted) logger.info('old positions deleted', { deleted });
    }),
  ];
  return () => timers.forEach(clearInterval);
}
