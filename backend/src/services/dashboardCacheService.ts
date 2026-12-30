import { Prisma } from '@prisma/client';

import { prisma } from '../configs/database';

interface CacheRecord {
  etag: string;
  payload: Record<string, unknown>;
  expiresAt: number;
}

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

export const setDashboardCache = (
  key: string,
  payload: Record<string, unknown>,
  etag: string,
  ttlMs = DEFAULT_TTL_MS
) => {
  memoryCache.set(key, {
    etag,
    payload,
    expiresAt: Date.now() + ttlMs,
  });

  if (process.env.NODE_ENV !== 'test') {
    void prisma.sharedCacheEntry
      .upsert({
        where: { key },
        create: {
          etag,
          expiresAt: new Date(Date.now() + ttlMs),
          key,
          payload: payload as Prisma.InputJsonValue,
        },
        update: {
          etag,
          expiresAt: new Date(Date.now() + ttlMs),
          payload: payload as Prisma.InputJsonValue,
        },
      })
      .catch(() => undefined);
  }
};

export const getSharedDashboardCache = async (key: string): Promise<CacheRecord | null> => {
  const local = getDashboardCache(key);
  if (local) return local;

  if (process.env.NODE_ENV === 'test') return null;

  try {
    const row = await prisma.sharedCacheEntry.findUnique({ where: { key } });
    if (!row || row.expiresAt.getTime() <= Date.now()) {
      return null;
    }
    const record: CacheRecord = {
      etag: row.etag,
      expiresAt: row.expiresAt.getTime(),
      payload: row.payload as Record<string, unknown>,
    };
    memoryCache.set(key, record);
    return record;
  } catch {
    return null;
  }
};

export const invalidateDashboardCache = () => {
  memoryCache.clear();
  if (process.env.NODE_ENV !== 'test') {
    void prisma.sharedCacheEntry.deleteMany().catch(() => undefined);
  }
};
