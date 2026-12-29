import { createHmac, randomBytes } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const STEP_MS = 30_000;

/** Base32, the format authenticator apps read. */
export function base32(bytes) {
  let bits = 0, value = 0, out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    for (bits += 8; bits >= 5; bits -= 5) out += ALPHABET[(value >>> (bits - 5)) & 31];
    value &= (1 << bits) - 1;
  }
  return bits ? out + ALPHABET[(value << (5 - bits)) & 31] : out;
}

export const newSecret = () => randomBytes(20);
export const counterAt = (now = Date.now()) => Math.floor(now / STEP_MS);

/** RFC 6238 with the settings every authenticator app supports: SHA-1, 30 seconds, 6 digits. */
export function totp(secret, counter) {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const hash = createHmac('sha1', secret).update(message).digest();
  const offset = hash.at(-1) & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** The step a code belongs to, or null. One step early or late is fine, for clocks that differ. */
export function matchCounter(secret, code, now = Date.now()) {
  const current = counterAt(now);
  return [current, current - 1, current + 1].find((c) => totp(secret, c) === code) ?? null;
}
