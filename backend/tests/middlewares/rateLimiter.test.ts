import { describe, expect, it } from '@jest/globals';

import {
  analyticsScopedRateLimiter,
  authRateLimiter,
  authWriteRateLimiter,
  dashboardRateLimiter,
  rateLimiter,
  uploadSignRateLimiter,
} from '../../src/middlewares/rateLimiter';

describe('rateLimiter middleware exports', () => {
  it('exposes configured rate limit middlewares for global, auth, analytics, dashboard, and media routes', () => {
    expect(typeof rateLimiter).toBe('function');
    expect(typeof authRateLimiter).toBe('function');
    expect(typeof authWriteRateLimiter).toBe('function');
    expect(typeof dashboardRateLimiter).toBe('function');
    expect(typeof analyticsScopedRateLimiter).toBe('function');
    expect(typeof uploadSignRateLimiter).toBe('function');
  });
});
