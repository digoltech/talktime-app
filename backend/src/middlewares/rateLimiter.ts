import type { Request, Response } from 'express';
import rateLimit, { type ClientRateLimitInfo, type Options, type Store } from 'express-rate-limit';

import { prisma } from '../configs/database';

const isProd = process.env.NODE_ENV === 'production';

/**
 * PostgreSQL-backed rate limit store so multiple stateless API servers share
 * rate-limit quotas without Redis. Uses per-prefix keys and cleans up expired buckets.
 */
class PostgresRateLimitStore implements Store {
  readonly prefix: string;
  private windowMs = 60_000;

  constructor(prefix: string) {
    this.prefix = prefix;
  }

  init(options: Options) {
    this.windowMs = options.windowMs;
  }

  private namespacedKey(key: string) {
    return `${this.prefix}:${key}`.slice(0, 190);
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const now = new Date();
    const nextReset = new Date(now.getTime() + this.windowMs);
    const fullKey = this.namespacedKey(key);

    try {
      const existing = await prisma.rateLimitCounter.findUnique({ where: { key: fullKey } });
      if (!existing || existing.resetAt <= now) {
        const created = await prisma.rateLimitCounter.upsert({
          where: { key: fullKey },
          create: { hits: 1, key: fullKey, resetAt: nextReset },
          update: { hits: 1, resetAt: nextReset },
        });
        return { resetTime: created.resetAt, totalHits: created.hits };
      }

      const updated = await prisma.rateLimitCounter.update({
        where: { key: fullKey },
        data: { hits: { increment: 1 } },
      });
      return { resetTime: updated.resetAt, totalHits: updated.hits };
    } catch {
      // Fail open so transient DB/mock issues do not block API availability
      return { resetTime: nextReset, totalHits: 1 };
    }
  }

  async decrement(key: string): Promise<void> {
    const fullKey = this.namespacedKey(key);
    try {
      await prisma.rateLimitCounter.updateMany({
        where: { hits: { gt: 0 }, key: fullKey },
        data: { hits: { decrement: 1 } },
      });
    } catch {
      // Ignore cleanup errors
    }
  }

  async resetKey(key: string): Promise<void> {
    const fullKey = this.namespacedKey(key);
    try {
      await prisma.rateLimitCounter.deleteMany({ where: { key: fullKey } });
    } catch {
      // Ignore cleanup errors
    }
  }
}

const buildDistributedStore = (prefix: string): Store | undefined =>
  process.env.NODE_ENV === 'test' && process.env.ENABLE_POSTGRES_RATE_LIMIT_IN_TEST !== 'true'
    ? undefined
    : new PostgresRateLimitStore(prefix);

const createRateLimitHandler =
  (code: string, message: string, retryAfterSeconds: number) => (_req: Request, res: Response) => {
    res.status(429).json({
      success: false,
      code,
      message,
      retryAfterSeconds,
    });
  };

export const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 250 : 2000,
  standardHeaders: true,
  legacyHeaders: false,
  store: buildDistributedStore('global'),
  handler: createRateLimitHandler(
    'RATE_LIMITED',
    'Too many requests. Please slow down and try again shortly.',
    900
  ),
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  store: buildDistributedStore('auth'),
  handler: createRateLimitHandler(
    'AUTH_RATE_LIMITED',
    'Too many authentication requests. Please try again in a few minutes.',
    900
  ),
});

export const authWriteRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 25 : 150,
  standardHeaders: true,
  legacyHeaders: false,
  store: buildDistributedStore('auth-write'),
  handler: createRateLimitHandler(
    'AUTH_WRITE_RATE_LIMITED',
    'Too many login or OTP attempts. Please wait and try again.',
    900
  ),
});

export const dashboardRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
  store: buildDistributedStore('dashboard'),
  handler: createRateLimitHandler(
    'DASHBOARD_RATE_LIMITED',
    'Too many dashboard requests. Please retry shortly.',
    60
  ),
});

const scopedKey = (req: Request) => {
  const userId = req.user?.id ? `u:${req.user.id}` : 'u:anon';
  const storeId = req.user?.storeId ? `s:${req.user.storeId}` : 's:none';
  return `${userId}|${storeId}|${req.path}`;
};

export const analyticsScopedRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: scopedKey,
  store: buildDistributedStore('analytics'),
  handler: createRateLimitHandler(
    'ANALYTICS_RATE_LIMITED',
    'Too many analytics requests. Please retry shortly.',
    60
  ),
});

export const uploadSignRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isProd ? 60 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: scopedKey,
  store: buildDistributedStore('upload-sign'),
  handler: createRateLimitHandler(
    'UPLOAD_SIGN_RATE_LIMITED',
    'Too many media signing requests. Please wait a moment and try again.',
    60
  ),
});
