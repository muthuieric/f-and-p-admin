import { z } from 'zod';
import { TtlCache } from '../lib/cache.js';
import { conflict } from '../lib/errors.js';
import { audit } from './audit.js';
import { createPinCheck, isFar, OK } from './pinCheck.js';

const KEY = 'pricing';
const MAX = 250_000; // M-Pesa's limit for one payment
const QUOTE_MS = 30 * 60_000;
const money = z.number().int('Use whole shillings').min(0).max(MAX);

export const pricingRules = z.object({
  enabled: z.boolean(),
  base: money,
  includedKm: z.number().min(0).max(1000),
  perKm: money,
  includedKg: z.number().min(0).max(1000),
  perKg: money,
  minimum: money,
  roundTo: z.number().int().min(1).max(1000),
}).refine((r) => !r.enabled || Math.max(r.base, r.minimum) > 0, { path: ['base'], message: 'Enter a base price or a minimum above zero' });

export const NO_PRICING = Object.freeze({ enabled: false, base: 0, includedKm: 0, perKm: 0, includedKg: 0, perKg: 0, minimum: 0, roundTo: 10 });

/** People type weights as "5 kg", "500g" or "2,5". Returns null if there is no number. */
export function parseKg(text) {
  const m = /(\d+(?:[.,]\d+)?)\s*(kg|kilo|g)?/i.exec(String(text ?? ''));
  if (!m) return null;
  const n = Number(m[1].replace(',', '.'));
  return m[2]?.toLowerCase() === 'g' ? n / 1000 : n;
}

export function priceOf(rules, km, kg) {
  const distance = Math.max(0, km - rules.includedKm) * rules.perKm;
  const weight = Math.ceil(Math.max(0, (kg ?? 0) - rules.includedKg)) * rules.perKg;
  const total = Math.max(rules.minimum, rules.base + distance + weight);
  return Math.min(MAX, Math.ceil(Number((total / rules.roundTo).toFixed(6))) * rules.roundTo);
}

export function createPricingService({ prisma, geocoder }) {
  // The road distance can change with traffic. Keeping it makes the price that
  // is charged the same as the price that was shown.
  const distances = new TtlCache({ max: 5000 });
  const checkPins = createPinCheck(geocoder);

  async function rules() {
    const row = await prisma.setting.findUnique({ where: { key: KEY } });
    const parsed = pricingRules.safeParse(row?.value);
    return parsed.success ? parsed.data : NO_PRICING;
  }

  /** Road distance from pickup to delivery, or null unless both are on the map. */
  async function distanceKm({ pickupLat, pickupLng, destLat, destLng }) {
    if ([pickupLat, pickupLng, destLat, destLng].some((n) => n == null)) return null;
    const key = [pickupLat, pickupLng, destLat, destLng].map((n) => n.toFixed(5)).join(',');
    return distances.wrap(key, QUOTE_MS, async () =>
      (await geocoder.route({ lat: pickupLat, lng: pickupLng }, { lat: destLat, lng: destLng })).distanceM / 1000);
  }

  /** The price, or null when prices are off or either address isn't pinned on the map. */
  async function quote({ pickupLat, pickupLng, destLat, destLng, weight }) {
    if ([pickupLat, pickupLng, destLat, destLng].some((n) => n == null)) return null;
    const r = await rules();
    if (!r.enabled) return null;
    const km = await distanceKm({ pickupLat, pickupLng, destLat, destLng });
    return { amount: priceOf(r, km, parseKg(weight)), distanceKm: Math.round(km * 10) / 10 };
  }

  /**
   * For bookings we didn't make ourselves. A pin far from the typed address gets
   * no automatic price: dispatch looks at it and sets one.
   */
  async function customerQuote(booking) {
    const price = await quote(booking);
    if (!price) return { amount: null, distanceKm: null, pin: OK };
    const pin = await checkPins(booking);
    return isFar(pin) ? { amount: null, distanceKm: null, pin } : { ...price, pin };
  }

  return {
    rules,
    quote,
    customerQuote,
    distanceKm,
    async save(ctx, value) {
      await prisma.$transaction([
        prisma.setting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } }),
        audit(prisma, ctx, 'pricing.updated', 'setting', KEY, value),
      ]);
      return value;
    },
    /** Stops a customer being charged a price they didn't see. */
    assertQuoted(now, quoted) {
      if (quoted == null) return;
      if (isFar(now.pin)) throw conflict('PIN_FAR', `The ${now.pin.issue} pin is about ${now.pin.km} km from the address you typed. Move the pin and book again.`);
      if (now.amount != null && now.amount !== quoted) throw conflict('PRICE_CHANGED', `The price is now KES ${now.amount.toLocaleString('en-KE')}. Check it and book again.`);
    },
  };
}
