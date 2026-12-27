/**
 * Small TTL cache with request coalescing. It lives in one process; to share it
 * across instances, implement the same three methods on top of Redis.
 */
export class TtlCache {
  constructor({ max = 1000 } = {}) {
    this.max = max;
    this.entries = new Map();
  }

  async wrap(key, ttlMs, load) {
    const hit = this.entries.get(key);
    if (hit && hit.expires > Date.now()) return hit.value;

    // Store the promise, so simultaneous misses share a single load
    const entry = { expires: Date.now() + ttlMs, value: Promise.resolve().then(load) };
    this.entries.delete(key);
    this.entries.set(key, entry);
    if (this.entries.size > this.max) this.entries.delete(this.entries.keys().next().value);
    try {
      return await entry.value;
    } catch (error) {
      if (this.entries.get(key) === entry) this.entries.delete(key);
      throw error;
    }
  }

  invalidate(prefix) {
    for (const key of this.entries.keys()) if (key.startsWith(prefix)) this.entries.delete(key);
  }

  clear() {
    this.entries.clear();
  }
}
