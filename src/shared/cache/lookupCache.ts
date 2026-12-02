import { BoundedCache } from './BoundedCache.ts';
type LookupResult = { data: unknown; cacheable: boolean; maxAgeMs?: number };
const cache = new BoundedCache<LookupResult>();
let activeScope: string | null = null;
export function invalidateLookups() { cache.clear(); }
export function resetLookups() { activeScope = null; cache.clear(); }
export async function readLookup<T>(scope: string, endpoint: string, load: () => Promise<{ data: T; cacheable: boolean; maxAgeMs?: number }>, ttlMs = 30_000): Promise<T> {
  if (scope !== activeScope) { cache.clear(); activeScope = scope; }
  const result = await cache.get(endpoint, load, value => Math.min(ttlMs, value.maxAgeMs ?? ttlMs), value => value.cacheable && value.data != null && (value.data as { success?: boolean }).success !== false);
  return result.data as T;
}
