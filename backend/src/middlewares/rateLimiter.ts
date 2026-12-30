import type { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';

const isProd = process.env.NODE_ENV === 'production';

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
  handler: createRateLimitHandler(
    'UPLOAD_SIGN_RATE_LIMITED',
    'Too many media signing requests. Please wait a moment and try again.',
    60
  ),
});
