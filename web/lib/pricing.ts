import type { PricingRules } from "@/types";

/** The same sum as server/src/services/pricing.js. Used for examples only: the API decides what is charged. */
export function priceOf(r: PricingRules, km: number, kg: number) {
  const distance = Math.max(0, km - r.includedKm) * r.perKm;
  const weight = Math.ceil(Math.max(0, kg - r.includedKg)) * r.perKg;
  const total = Math.max(r.minimum, r.base + distance + weight);
  const step = Math.max(1, r.roundTo);
  return Math.min(250_000, Math.ceil(Number((total / step).toFixed(6))) * step);
}
