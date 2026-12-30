import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';

import { logWarn } from '../utils/logger';

export interface SpanRecord {
  attributes?: Record<string, boolean | number | string | undefined>;
  durationMs: number;
  errorMessage?: string;
  name: string;
  parentSpanId?: string;
  spanId: string;
  startOffsetMs: number;
  status: 'ERROR' | 'OK';
}

export interface CompletedTrace {
  correlationId?: string;
  method: string;
  recordedAt: string;
  route: string;
  slowestStep: { durationMs: number; name: string } | null;
  spans: SpanRecord[];
  statusCode: number;
  totalMs: number;
  traceId: string;
  traceparent: string;
}

interface ActiveTraceContext {
  correlationId?: string;
  method: string;
  parentSpanId?: string;
  rootSpanId: string;
  route: string;
  spanStack: string[];
  spans: SpanRecord[];
  startedNs: bigint;
  traceId: string;
}

const traceStorage = new AsyncLocalStorage<ActiveTraceContext>();
const recentTraces: CompletedTrace[] = [];
const MAX_STORED_TRACES = 100;
const SLOW_TRACE_LOG_MS = Number(process.env.OTEL_SLOW_TRACE_MS || 500);

const randomHex = (bytes: number) => crypto.randomBytes(bytes).toString('hex');

const parseIncomingTraceparent = (headerValue?: string | null) => {
  if (!headerValue) return null;
  const match = headerValue.trim().match(/^00-([a-f0-9]{32})-([a-f0-9]{16})-[a-f0-9]{2}$/i);
  if (!match) return null;
  return {
    parentSpanId: match[2].toLowerCase(),
    traceId: match[1].toLowerCase(),
  };
};

export const formatTraceparent = (traceId: string, spanId: string) => `00-${traceId}-${spanId}-01`;

export function startRequestTrace(options: {
  correlationId?: string;
  incomingTraceparent?: string | null;
  method: string;
  route: string;
}): ActiveTraceContext {
  const parsed = parseIncomingTraceparent(options.incomingTraceparent);
  const rootSpanId = randomHex(8);
  return {
    correlationId: options.correlationId,
    method: options.method,
    parentSpanId: parsed?.parentSpanId,
    rootSpanId,
    route: options.route,
    spanStack: [rootSpanId],
    spans: [],
    startedNs: process.hrtime.bigint(),
    traceId: parsed?.traceId ?? randomHex(16),
  };
}

export function runInTraceContext<T>(ctx: ActiveTraceContext, fn: () => T): T {
  return traceStorage.run(ctx, fn);
}

export function getActiveTraceMetadata() {
  const ctx = traceStorage.getStore();
  if (!ctx) return null;
  const currentSpanId = ctx.spanStack[ctx.spanStack.length - 1] || ctx.rootSpanId;
  return {
    spanId: currentSpanId,
    traceId: ctx.traceId,
    traceparent: formatTraceparent(ctx.traceId, currentSpanId),
  };
}

export async function withSpan<T>(
  name: string,
  attributes: Record<string, boolean | number | string | undefined>,
  fn: () => Promise<T>
): Promise<T> {
  const ctx = traceStorage.getStore();
  if (!ctx) {
    return fn();
  }

  const spanId = randomHex(8);
  const parentSpanId = ctx.spanStack[ctx.spanStack.length - 1] || ctx.rootSpanId;
  const spanStartNs = process.hrtime.bigint();
  ctx.spanStack.push(spanId);

  let status: 'ERROR' | 'OK' = 'OK';
  let errorMessage: string | undefined;

  try {
    return await fn();
  } catch (error) {
    status = 'ERROR';
    errorMessage = error instanceof Error ? error.message : String(error);
    throw error;
  } finally {
    const spanEndNs = process.hrtime.bigint();
    if (ctx.spanStack[ctx.spanStack.length - 1] === spanId) {
      ctx.spanStack.pop();
    }
    const durationMs = Number(spanEndNs - spanStartNs) / 1_000_000;
    const startOffsetMs = Number(spanStartNs - ctx.startedNs) / 1_000_000;

    ctx.spans.push({
      attributes,
      durationMs: Math.round(durationMs * 100) / 100,
      errorMessage,
      name,
      parentSpanId,
      spanId,
      startOffsetMs: Math.round(startOffsetMs * 100) / 100,
      status,
    });
  }
}

export function finishRequestTrace(
  ctx: ActiveTraceContext,
  statusCode: number,
  route?: string
): CompletedTrace {
  const endNs = process.hrtime.bigint();
  const totalMs = Math.round((Number(endNs - ctx.startedNs) / 1_000_000) * 100) / 100;
  const resolvedRoute = route || ctx.route;
  const sortedByDuration = [...ctx.spans].sort((a, b) => b.durationMs - a.durationMs);
  const slowest = sortedByDuration[0]
    ? { durationMs: sortedByDuration[0].durationMs, name: sortedByDuration[0].name }
    : null;

  const trace: CompletedTrace = {
    correlationId: ctx.correlationId,
    method: ctx.method,
    recordedAt: new Date().toISOString(),
    route: resolvedRoute,
    slowestStep: slowest,
    spans: ctx.spans,
    statusCode,
    totalMs,
    traceId: ctx.traceId,
    traceparent: formatTraceparent(ctx.traceId, ctx.rootSpanId),
  };

  recentTraces.unshift(trace);
  if (recentTraces.length > MAX_STORED_TRACES) {
    recentTraces.length = MAX_STORED_TRACES;
  }

  if (totalMs >= SLOW_TRACE_LOG_MS || statusCode >= 500) {
    logWarn('otel.trace.slow_or_error', {
      correlationId: trace.correlationId,
      method: trace.method,
      route: trace.route,
      slowestStep: trace.slowestStep,
      spanCount: trace.spans.length,
      statusCode: trace.statusCode,
      totalMs: trace.totalMs,
      traceId: trace.traceId,
    });
  }

  return trace;
}

export function getRecentTraces(options?: { limit?: number; minDurationMs?: number }) {
  const limit = Math.min(Math.max(options?.limit ?? 25, 1), MAX_STORED_TRACES);
  const minDurationMs = options?.minDurationMs ?? 0;
  return recentTraces.filter((trace) => trace.totalMs >= minDurationMs).slice(0, limit);
}

export function getTraceById(traceId: string) {
  return recentTraces.find((trace) => trace.traceId === traceId) || null;
}

export function clearRecordedTraces() {
  recentTraces.length = 0;
}
