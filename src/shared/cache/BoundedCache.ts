/** Memory-only JSON lookup cache. No persistent data, no stale-on-error fallback. */
type Entry<T> = { value: T; expires: number; bytes: number };
export class BoundedCache<T> {
  private entries = new Map<string, Entry<T>>();
  private pending = new Map<string, Promise<T>>();
  private generation = 0;
  private bytes = 0;
  private readonly limits: { maxEntries: number; maxBytes: number; maxEntryBytes: number; maxPending: number };
  private readonly now: () => number;
  constructor(limits = { maxEntries: 24, maxBytes: 1024 * 1024, maxEntryBytes: 256 * 1024, maxPending: 12 }, now = Date.now) { this.limits = limits; this.now = now; }
  get size() { return this.entries.size; }
  get byteSize() { return this.bytes; }
  private remove(key: string) {
    const entry = this.entries.get(key);
    if (entry) { this.bytes -= entry.bytes; this.entries.delete(key); }
  }
  clear() {
    this.generation++;
    this.entries.clear(); this.pending.clear(); this.bytes = 0;
  }
  async get(key: string, load: () => Promise<T>, ttlMs: number | ((value: T) => number), canStore: (value: T) => boolean = () => true): Promise<T> {
    for (const [k, entry] of this.entries) if (entry.expires <= this.now()) this.remove(k);
    const hit = this.entries.get(key);
    if (hit) { this.entries.delete(key); this.entries.set(key, hit); return structuredClone(hit.value); }
    const active = this.pending.get(key);
    if (active) return structuredClone(await active);
    // Never retain an unbounded number of promises.
    if (this.pending.size >= this.limits.maxPending) return load();
    const generation = this.generation;
    const task = Promise.resolve().then(load).then(value => {
      const ttl = typeof ttlMs === "function" ? ttlMs(value) : ttlMs;
      if (generation !== this.generation || ttl <= 0 || !canStore(value)) return value;
      try {
        const serialized = JSON.stringify(value);
        if (serialized === undefined) return value;
        const bytes = new TextEncoder().encode(serialized).byteLength;
        if (bytes > this.limits.maxEntryBytes || bytes > this.limits.maxBytes) return value;
        this.remove(key);
        while (this.entries.size && (this.entries.size >= this.limits.maxEntries || this.bytes + bytes > this.limits.maxBytes)) {
          const oldest = this.entries.keys().next().value;
          if (oldest === undefined) break;
          this.remove(oldest);
        }
        if (this.limits.maxEntries > 0) {
          this.entries.set(key, { value: JSON.parse(serialized), expires: this.now() + ttl, bytes });
          this.bytes += bytes;
        }
      } catch { /* Non-JSON responses are never cached. */ }
      return value;
    });
    this.pending.set(key, task);
    try { return structuredClone(await task); }
    finally { if (this.pending.get(key) === task) this.pending.delete(key); }
  }
}
