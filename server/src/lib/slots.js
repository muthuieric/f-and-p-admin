import { z } from 'zod';

/** Start and end hours, Nairobi time. The web app and driver app show the same ones. */
export const SLOTS = [[8, 12], [12, 16], [16, 20]];
const MAX_DAYS = 30;

export function slotWindow({ date, slot }, now = new Date()) {
  const [from, to] = SLOTS[slot];
  const at = (hour) => new Date(`${date}T${String(hour).padStart(2, '0')}:00:00+03:00`);
  if (at(to) <= now) return { error: 'That time has passed. Choose a later one.' };
  if (at(from) - now > MAX_DAYS * 86_400_000) return { error: `Choose a day in the next ${MAX_DAYS} days.` };
  return { from: at(from), to: at(to) };
}

/** Turns { date, slot } into { from, to }. */
export const slotChoice = z.object({ date: z.iso.date(), slot: z.number().int().min(0).max(SLOTS.length - 1) }).transform((value, ctx) => {
  const window = slotWindow(value);
  if (!window.error) return window;
  ctx.addIssue({ code: 'custom', message: window.error });
  return z.NEVER;
});
