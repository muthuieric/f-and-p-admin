import { z } from 'zod';
import { logger } from '../lib/logger.js';
import { utc } from '../lib/sql.js';
import { audit } from './audit.js';

const KEY = 'riderPay';
export const riderPayRules = z.object({
  enabled: z.boolean(),
  perDelivery: z.number().int().min(0).max(100_000),
  // Missing in rules saved before pay per km existed
  includedKm: z.number().min(0).max(1000).default(0),
  perKm: z.number().int().min(0).max(10_000).default(0),
});
const OFF = Object.freeze({ enabled: false, perDelivery: 0, includedKm: 0, perKm: 0 });
const WEEKS = 8;

/** Without a known distance, only the fixed part is paid. */
export const payOf = (r, km) => r.perDelivery + Math.round(Math.max(0, (km ?? 0) - r.includedKm) * r.perKm);

/** Monday 00:00 in Nairobi, `back` weeks ago. */
export function weekStart(back = 0, now = new Date()) {
  const local = new Date(now.getTime() + 3 * 3_600_000);
  local.setUTCHours(0, 0, 0, 0);
  local.setUTCDate(local.getUTCDate() - ((local.getUTCDay() + 6) % 7) - back * 7);
  return new Date(local.getTime() - 3 * 3_600_000);
}

export function createRiderPayService({ prisma, pricing }) {
  async function rules() {
    const parsed = riderPayRules.safeParse((await prisma.setting.findUnique({ where: { key: KEY } }))?.value);
    return parsed.success ? parsed.data : OFF;
  }
  return {
    rules,
    /** Stored on the job when it is delivered, so a new rate never changes past pay. */
    async forDelivery(shipment) {
      const r = await rules();
      if (!r.enabled) return { riderPay: null, riderKm: null };
      let km = null;
      if (r.perKm) {
        // A map problem must not stop a delivery from being saved
        km = await pricing.distanceKm(shipment).catch((error) => { logger.error('rider distance failed', { error }); return null; });
      }
      return { riderPay: payOf(r, km), riderKm: km == null ? null : Math.round(km * 10) / 10 };
    },
    async save(ctx, value) {
      await prisma.$transaction([
        prisma.setting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } }),
        audit(prisma, ctx, 'rider_pay.updated', 'setting', KEY, value),
      ]);
      return value;
    },
    async earnings(driverId) {
      const since = weekStart(WEEKS - 1);
      const rows = await prisma.$queryRaw`
        SELECT to_char(date_trunc('week', "deliveredAt" + interval '3 hours'), 'YYYY-MM-DD') AS week, count(*)::int AS jobs, coalesce(sum("riderPay"), 0)::int AS amount
        FROM "Shipment" WHERE "driverId" = ${driverId} AND "status" = 'Delivered' AND "deliveredAt" >= ${utc(since)} GROUP BY 1`;
      const { _avg, _count } = await prisma.shipment.aggregate({ where: { driverId, rating: { not: null } }, _avg: { rating: true }, _count: true });
      return {
        enabled: (await rules()).enabled,
        rating: _count ? Math.round(_avg.rating * 10) / 10 : null,
        ratings: _count,
        weeks: Array.from({ length: WEEKS }, (_, i) => {
          const week = new Date(weekStart(i).getTime() + 3 * 3_600_000).toISOString().slice(0, 10);
          const row = rows.find((r) => r.week === week);
          return { week, jobs: row?.jobs ?? 0, amount: row?.amount ?? 0 };
        }),
      };
    },
  };
}
