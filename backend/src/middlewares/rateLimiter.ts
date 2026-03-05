import rateLimit from 'express-rate-limit';
import type { Request } from 'express';

export const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 250,
  standardHeaders: true,
  legacyHeaders: false,
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});

export const dashboardRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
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
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      code: 'ANALYTICS_RATE_LIMITED',
      message: 'Too many analytics requests. Please retry shortly.',
      retryAfterSeconds: 60,
    });
  },
});
