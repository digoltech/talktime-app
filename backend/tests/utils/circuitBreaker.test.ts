import { describe, expect, it, jest } from '@jest/globals';

import { CircuitBreaker, CircuitBreakerOpenError } from '../../src/utils/circuitBreaker.js';

describe('CircuitBreaker', () => {
  it('opens after reaching failureThreshold, fast-fails, and closes after recovery probe', async () => {
    let nowMs = 1_000_000;
    const dateNowSpy = jest.spyOn(Date, 'now').mockImplementation(() => nowMs);

    try {
      const breaker = new CircuitBreaker('test-external-service', {
        callTimeoutMs: 500,
        failureThreshold: 2,
        halfOpenMaxCalls: 1,
        resetTimeoutMs: 5_000,
      });

      await expect(
        breaker.execute(async () => {
          throw new Error('upstream 502');
        })
      ).rejects.toThrow('upstream 502');
      expect(breaker.getSnapshot().state).toBe('CLOSED');

      await expect(
        breaker.execute(async () => {
          throw new Error('upstream 503');
        })
      ).rejects.toThrow('upstream 503');
      expect(breaker.getSnapshot().state).toBe('OPEN');

      // While OPEN, upstream callback must NOT even be invoked
      const skippedFn = jest.fn(async () => 'should-not-run');
      await expect(breaker.execute(skippedFn)).rejects.toBeInstanceOf(CircuitBreakerOpenError);
      expect(skippedFn).not.toHaveBeenCalled();

      // Advance past resetTimeoutMs -> HALF_OPEN -> probe succeeds -> CLOSED
      nowMs += 6_000;
      const recovered = await breaker.execute(async () => 'ok');
      expect(recovered).toBe('ok');
      expect(breaker.getSnapshot().state).toBe('CLOSED');
    } finally {
      dateNowSpy.mockRestore();
    }
  });

  it('times out hanging external calls so slow dependencies do not stall workers', async () => {
    const breaker = new CircuitBreaker('slow-service', {
      callTimeoutMs: 25,
      failureThreshold: 2,
    });

    await expect(
      breaker.execute(
        () =>
          new Promise((resolve) => {
            setTimeout(() => resolve('too-late'), 200);
          })
      )
    ).rejects.toThrow(/timed out after 25ms/i);
  });
});
