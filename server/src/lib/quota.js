/** Counts uses per key in a fixed window. Lives in one process, like the rate limits. */
export class Quota {
  constructor({ limit, windowMs, maxKeys = 50_000 }) {
    Object.assign(this, { limit, windowMs, maxKeys, uses: new Map() });
  }

  /** Takes `n` uses, or none at all and returns false. */
  take(key, n = 1, now = Date.now()) {
    let entry = this.uses.get(key);
    if (!entry || entry.until <= now) {
      entry = { count: 0, until: now + this.windowMs };
      this.uses.delete(key);
      this.uses.set(key, entry);
      if (this.uses.size > this.maxKeys) this.uses.delete(this.uses.keys().next().value);
    }
    if (entry.count + n > this.limit) return false;
    entry.count += n;
    return true;
  }

  giveBack(key) {
    const entry = this.uses.get(key);
    if (entry?.count) entry.count--;
  }
}
