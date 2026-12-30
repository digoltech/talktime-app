import { withSpan } from '../observability/tracer';

import { logWarn } from './logger';

export type CircuitState = 'CLOSED' | 'HALF_OPEN' | 'OPEN';

export interface CircuitBreakerOptions {
  callTimeoutMs?: number;
  failureThreshold?: number;
  halfOpenMaxCalls?: number;
  resetTimeoutMs?: number;
}

export interface CircuitBreakerSnapshot {
  failures: number;
  lastError: string | null;
  name: string;
  openedAt: string | null;
  state: CircuitState;
  successes: number;
}

export class CircuitBreakerOpenError extends Error {
  readonly code = 'SERVICE_CIRCUIT_OPEN';
  readonly service: string;
  readonly statusCode = 503;

  constructor(service: string) {
    super(`External service "${service}" is temporarily unavailable (circuit open).`);
    this.name = 'CircuitBreakerOpenError';
    this.service = service;
  }
}

export class CircuitBreaker {
  readonly name: string;
  private readonly callTimeoutMs: number;
  private readonly failureThreshold: number;
  private readonly halfOpenMaxCalls: number;
  private readonly resetTimeoutMs: number;

  private failures = 0;
  private halfOpenCalls = 0;
  private lastError: string | null = null;
  private openedAtMs: number | null = null;
  private state: CircuitState = 'CLOSED';
  private successes = 0;

  constructor(name: string, options?: CircuitBreakerOptions) {
    this.name = name;
    this.failureThreshold = options?.failureThreshold ?? 4;
    this.resetTimeoutMs = options?.resetTimeoutMs ?? 30_000;
    this.halfOpenMaxCalls = options?.halfOpenMaxCalls ?? 2;
    this.callTimeoutMs = options?.callTimeoutMs ?? 12_000;
  }

  private transition(next: CircuitState, reason?: string) {
    if (this.state === next) return;
    const prev = this.state;
    this.state = next;
    logWarn('circuit_breaker.transition', {
      from: prev,
      reason,
      service: this.name,
      to: next,
    });
  }

  getSnapshot(): CircuitBreakerSnapshot {
    if (
      this.state === 'OPEN' &&
      this.openedAtMs !== null &&
      Date.now() - this.openedAtMs >= this.resetTimeoutMs
    ) {
      this.transition('HALF_OPEN', 'reset_timeout_elapsed');
      this.halfOpenCalls = 0;
    }

    return {
      failures: this.failures,
      lastError: this.lastError,
      name: this.name,
      openedAt: this.openedAtMs ? new Date(this.openedAtMs).toISOString() : null,
      state: this.state,
      successes: this.successes,
    };
  }

  reset() {
    this.state = 'CLOSED';
    this.failures = 0;
    this.halfOpenCalls = 0;
    this.openedAtMs = null;
    this.lastError = null;
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    const snap = this.getSnapshot();
    if (snap.state === 'OPEN') {
      throw new CircuitBreakerOpenError(this.name);
    }

    if (this.state === 'HALF_OPEN') {
      if (this.halfOpenCalls >= this.halfOpenMaxCalls) {
        throw new CircuitBreakerOpenError(this.name);
      }
      this.halfOpenCalls += 1;
    }

    return withSpan(`external.${this.name}`, { circuitState: this.state }, async () => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const timeoutPromise = new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            reject(new Error(`${this.name} request timed out after ${this.callTimeoutMs}ms`));
          }, this.callTimeoutMs);
        });

        const result = await Promise.race([fn(), timeoutPromise]);
        if (timer) clearTimeout(timer);

        this.failures = 0;
        this.lastError = null;
        this.successes += 1;
        if (this.state === 'HALF_OPEN') {
          this.openedAtMs = null;
          this.halfOpenCalls = 0;
          this.transition('CLOSED', 'half_open_probe_succeeded');
        }

        return result;
      } catch (error) {
        if (timer) clearTimeout(timer);
        this.failures += 1;
        this.lastError = error instanceof Error ? error.message : String(error);

        if (this.state === 'HALF_OPEN' || this.failures >= this.failureThreshold) {
          this.openedAtMs = Date.now();
          this.halfOpenCalls = 0;
          this.transition('OPEN', this.lastError);
        }

        throw error;
      }
    });
  }
}

const breakerRegistry = new Map<string, CircuitBreaker>();

export function getCircuitBreaker(name: string, options?: CircuitBreakerOptions): CircuitBreaker {
  const existing = breakerRegistry.get(name);
  if (existing) return existing;
  const created = new CircuitBreaker(name, options);
  breakerRegistry.set(name, created);
  return created;
}

export function getAllCircuitBreakerSnapshots(): CircuitBreakerSnapshot[] {
  return Array.from(breakerRegistry.values()).map((breaker) => breaker.getSnapshot());
}

export function resetAllCircuitBreakers() {
  for (const breaker of breakerRegistry.values()) {
    breaker.reset();
  }
}
