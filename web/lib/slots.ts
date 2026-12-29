/** The same hours as server/src/lib/slots.js. */
export const SLOTS = [
  { label: "8:00 to 12:00", from: 8, to: 12 },
  { label: "12:00 to 16:00", from: 12, to: 16 },
  { label: "16:00 to 20:00", from: 16, to: 20 },
];
export interface SlotChoice {
  date: string;
  slot: number;
}
const TZ = "Africa/Nairobi";
const HOUR = 3_600_000;

/** Every slot that can still be chosen, from today on. */
export function openSlots(days = 7, now = Date.now()): (SlotChoice & { label: string })[] {
  return Array.from({ length: days }, (_, i) => {
    const local = new Date(now + 3 * HOUR + i * 24 * HOUR);
    const date = local.toISOString().slice(0, 10);
    const day = i === 0 ? "Today" : i === 1 ? "Tomorrow" : new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" }).format(local);
    return SLOTS.map((s, slot) => ({ date, slot, label: `${day}, ${s.label}`, ends: Date.parse(`${date}T${s.to}:00:00+03:00`) }))
      // An hour is the least a rider needs
      .filter((s) => s.ends - now > HOUR)
      .map(({ date: d, slot, label }) => ({ date: d, slot, label }));
  }).flat();
}

const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: TZ });
const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
export const formatWindow = (from?: string | null, to?: string | null) => (from && to ? `${day.format(new Date(from))}, ${time.format(new Date(from))} to ${time.format(new Date(to))}` : null);
