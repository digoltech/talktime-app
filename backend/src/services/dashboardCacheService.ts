type CacheRecord = {
  etag: string;
  payload: Record<string, unknown>;
  expiresAt: number;
};

const memoryCache = new Map<string, CacheRecord>();
const DEFAULT_TTL_MS = 45_000;

export const getDashboardCache = (key: string) => {
  const found = memoryCache.get(key);
  if (!found) return null;
  if (Date.now() > found.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return found;
};

export const setDashboardCache = (key: string, payload: Record<string, unknown>, etag: string, ttlMs = DEFAULT_TTL_MS) => {
  memoryCache.set(key, {
    etag,
    payload,
    expiresAt: Date.now() + ttlMs,
  });
};

export const invalidateDashboardCache = () => {
  memoryCache.clear();
};

