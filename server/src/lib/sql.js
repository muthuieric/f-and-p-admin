import { Prisma } from '@prisma/client';

/**
 * A date for raw queries. Prisma stores UTC in columns without a time zone, and
 * the text keeps its "Z", so the database's own time zone makes no difference.
 */
export const utc = (date) => Prisma.sql`(${date.toISOString()}::text::timestamptz AT TIME ZONE 'UTC')`;
