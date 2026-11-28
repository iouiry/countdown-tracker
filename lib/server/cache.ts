import "server-only";

interface Entry {
  value: unknown;
  expires: number;
}

// Kept on globalThis so dev hot-reloads don't drop the cache.
const g = globalThis as typeof globalThis & { __countdownCache?: Map<string, Entry> };
const store = (g.__countdownCache ??= new Map<string, Entry>());

export const HOUR = 3_600_000;

/** In-memory TTL cache. `fresh` skips the cached value and refills it. */
export async function cached<T>(
  key: string,
  ttlMs: number,
  fn: () => Promise<T>,
  fresh = false,
): Promise<T> {
  const hit = store.get(key);
  if (!fresh && hit && hit.expires > Date.now()) return hit.value as T;
  const value = await fn();
  store.set(key, { value, expires: Date.now() + ttlMs });
  return value;
}
