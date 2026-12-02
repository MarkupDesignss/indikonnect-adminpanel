import test from 'node:test';
import assert from 'node:assert/strict';
import { BoundedCache } from '../src/shared/cache/BoundedCache.ts';
import { readLookup, resetLookups, invalidateLookups } from '../src/shared/cache/lookupCache.ts';
const limits = { maxEntries: 2, maxBytes: 128, maxEntryBytes: 64, maxPending: 2 };
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
test('TTL expiry, hit isolation and LRU entry limit', async () => {
  let now = 0, calls = 0;
  const c = new BoundedCache(limits, () => now);
  const load = async () => ({ id: ++calls });
  const first = await c.get('a', load, 30); first.id = 99;
  assert.equal((await c.get('a', load, 30)).id, 1);
  await c.get('b', load, 30); await c.get('a', load, 30); await c.get('c', load, 30);
  assert.equal(c.size, 2); assert.equal((await c.get('b', load, 30)).id, 4);
  now = 31; assert.equal((await c.get('b', load, 30)).id, 5);
});
test('oversized entries and rejected responses are never cached', async () => {
  const c = new BoundedCache(limits);
  await c.get('large', async () => 'x'.repeat(100), 1000); assert.equal(c.size, 0);
  await assert.rejects(c.get('bad', async () => { throw Error('bad'); }, 1000));
  assert.equal(await c.get('bad', async () => 'good', 1000), 'good');
  await c.get('not-cacheable', async () => 'x', 1000, () => false); assert.equal(c.size, 1);
});
test('concurrent reads deduplicate; clear prevents stale in-flight repopulation', async () => {
  const c = new BoundedCache(limits); const d = deferred(); let calls = 0;
  const load = () => { calls++; return d.promise; };
  const a = c.get('a', load, 1000); const b = c.get('a', load, 1000);
  await Promise.resolve(); assert.equal(calls, 1);
  c.clear(); await c.get('a', async () => 'new', 1000);
  d.resolve('old'); assert.deepEqual(await Promise.all([a,b]), ['old','old']);
  assert.equal(await c.get('a', async () => 'wrong', 1000), 'new');
});
test('byte budget and pending budget remain bounded', async () => {
  const c = new BoundedCache({ ...limits, maxEntries: 10, maxBytes: 90 });
  await c.get('a', async () => 'x'.repeat(50), 1000); await c.get('b', async () => 'y'.repeat(50), 1000);
  assert.equal(c.size, 1); assert.ok(c.byteSize <= 90);
  const d = deferred(); const a = c.get('1', () => d.promise, 1000); const b = c.get('2', () => d.promise, 1000);
  await c.get('3', async () => 'uncached', 1000); d.resolve('done'); await Promise.all([a,b]);
  assert.equal(await c.get('3', async () => 'fresh', 1000), 'fresh');
});
test('portal/session change, mutation invalidation, non-cacheable and unsuccessful responses', async () => {
  resetLookups(); let n = 0; const load = async () => ({ data: { success: true, n: ++n }, cacheable: true });
  assert.equal((await readLookup('admin:one','/categories',load)).n, 1);
  assert.equal((await readLookup('admin:one','/categories',load)).n, 1);
  assert.equal((await readLookup('sales:two','/categories',load)).n, 2);
  invalidateLookups(); assert.equal((await readLookup('sales:two','/categories',load)).n, 3);
  resetLookups(); assert.equal((await readLookup('sales:two','/categories',load)).n, 4);
  const forbidden = async () => ({data: { success: false, n: ++n }, cacheable: true});
  assert.notEqual((await readLookup('sales:two','/brands',forbidden)).n,(await readLookup('sales:two','/brands',forbidden)).n);
  const noStore = async () => ({data: { n: ++n }, cacheable: false});
  assert.notEqual((await readLookup('sales:two','/tax-categories',noStore)).n,(await readLookup('sales:two','/tax-categories',noStore)).n);
});
