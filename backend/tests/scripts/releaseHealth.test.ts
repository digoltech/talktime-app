import { describe, expect, it, jest } from '@jest/globals';

import {
  checkRemoteReleaseHealth,
  evaluateReleaseHealth,
} from '../../scripts/verify-release-health.js';

describe('Release Health Gate & Auto-Rollback', () => {
  it('passes healthy release metrics and closed circuit breakers', () => {
    const gate = evaluateReleaseHealth({
      metrics: {
        circuitBreakers: [{ name: 'supabase-storage', state: 'CLOSED' }],
        overallLatency: { p95: 180, sampleSize: 40 },
        status: 'healthy',
        success: true,
      },
      ready: { database: 'connected', status: 'ready', success: true },
    });

    expect(gate.healthy).toBe(true);
    expect(gate.rollbackRecommended).toBe(false);
    expect(gate.reasons).toHaveLength(0);
  });

  it('recommends rollback when DB readiness fails, p95 regresses, or a circuit is OPEN', () => {
    const gate = evaluateReleaseHealth(
      {
        metrics: {
          circuitBreakers: [{ name: 'gupshup-whatsapp', state: 'OPEN' }],
          overallLatency: { p95: 2400, sampleSize: 25 },
          status: 'healthy',
          success: true,
        },
        ready: { database: 'disconnected', status: 'not ready', success: false },
      },
      1500
    );

    expect(gate.healthy).toBe(false);
    expect(gate.rollbackRecommended).toBe(true);
    expect(gate.reasons).toHaveLength(3);
  });

  it('retries remote health check and triggers rollbackRecommendation on persistent failure', async () => {
    const failingFetch = jest.fn(async () => ({
      json: async () => ({ database: 'disconnected', status: 'not ready', success: false }),
      ok: false,
    })) as unknown as typeof fetch;

    const result = await checkRemoteReleaseHealth({
      baseUrl: 'https://api.example.com',
      fetcher: failingFetch,
      retries: 2,
      retryDelayMs: 1,
    });

    expect(result.healthy).toBe(false);
    expect(result.rollbackRecommended).toBe(true);
    expect(failingFetch).toHaveBeenCalledTimes(4);
  });
});
