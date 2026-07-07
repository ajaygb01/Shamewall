/**
 * Server-side cache + single-flight — the answer to the Camo problem.
 *
 * GitHub proxies every README image through its Camo cache, so thousands of
 * embeds must resolve to a handful of real GitHub API calls. We cache the
 * finished card keyed by (username + theme + limit + nsfw + format) for 4h,
 * and dedupe concurrent misses so a popular profile only stampedes GitHub once.
 */

import { LRUCache } from 'lru-cache';

const FOUR_HOURS = 1000 * 60 * 60 * 4;

export type CachedCard = {
  body: string | Buffer;
  contentType: string;
};

const cache = new LRUCache<string, CachedCard>({
  max: 5000,
  ttl: FOUR_HOURS,
});

const inFlight = new Map<string, Promise<CachedCard>>();

export function cacheKey(parts: {
  username: string;
  theme: string;
  limit: number;
  nsfw: boolean;
  format: string;
  title?: string;
}): string {
  return [
    parts.username.toLowerCase(),
    parts.theme,
    parts.limit,
    parts.nsfw ? 'nsfw' : 'sfw',
    parts.format,
    parts.title ?? '',
  ].join('|');
}

/**
 * Return the cached card, or compute it exactly once across all concurrent
 * callers for the same key.
 */
export async function getOrCompute(
  key: string,
  compute: () => Promise<CachedCard>,
): Promise<CachedCard> {
  const hit = cache.get(key);
  if (hit) return hit;

  const pending = inFlight.get(key);
  if (pending) return pending;

  const promise = (async () => {
    const result = await compute();
    cache.set(key, result);
    return result;
  })().finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, promise);
  return promise;
}
