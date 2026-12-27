/** Returns a Safaricom-style 2547XXXXXXXX / 2541XXXXXXXX number, or null. */
export function normalizeKenyanPhone(input) {
  const digits = String(input ?? '').replace(/[\s()+-]/g, '');
  const local = digits.replace(/^(?:254|0)/, '');
  return /^[17]\d{8}$/.test(local) ? `254${local}` : null;
}
