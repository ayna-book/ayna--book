// ayna-media-cache-guard.js — CacheStorage TTL cleanup & storage quota inspection

export async function pruneExpiredMediaCache(cacheName = "ayna-media-v1", maxAgeMs = 7 * 86400e3) {
  if (typeof caches === "undefined") {
    return { supported: false, deletedCount: 0 };
  }
  const cache = await caches.open(cacheName);
  const requests = await cache.keys();
  const now = Date.now();
  let deletedCount = 0;

  for (const req of requests) {
    const res = await cache.match(req);
    const dateHeader = res?.headers?.get("date");
    const ts = dateHeader ? Date.parse(dateHeader) : 0;
    if (ts && now - ts > maxAgeMs) {
      await cache.delete(req);
      deletedCount += 1;
    }
  }
  return { supported: true, deletedCount, remaining: requests.length - deletedCount };
}

export async function getStorageQuotaSummary() {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) {
    return { supported: false };
  }
  const { usage = 0, quota = 0 } = await navigator.storage.estimate();
  const ratio = quota > 0 ? usage / quota : 0;
  return {
    supported: true,
    usageMB: Number((usage / (1024 * 1024)).toFixed(2)),
    quotaMB: Number((quota / (1024 * 1024)).toFixed(2)),
    usagePercent: Number((ratio * 100).toFixed(2))
  };
}