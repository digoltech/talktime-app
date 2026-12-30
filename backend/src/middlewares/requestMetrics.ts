import type { NextFunction, Request, Response } from 'express';

import {
  finishRequestTrace,
  formatTraceparent,
  runInTraceContext,
  startRequestTrace,
} from '../observability/tracer';
import { getRouteP95, recordRequestMetric } from '../services/metricsService';
import { logInfo, logWarn } from '../utils/logger';

export const requestMetrics = (req: Request, res: Response, next: NextFunction) => {
  const startedAt = Date.now();
  const initialRoute = String(req.path || req.originalUrl || 'unknown');
  const traceCtx = startRequestTrace({
    correlationId: req.correlationId,
    incomingTraceparent: req.header('traceparent'),
    method: req.method,
    route: initialRoute,
  });

  res.setHeader('X-Trace-Id', traceCtx.traceId);
  res.setHeader('traceparent', formatTraceparent(traceCtx.traceId, traceCtx.rootSpanId));

  const originalEnd = res.end.bind(res);

  res.end = ((...args: Parameters<Response['end']>) => {
    const durationMs = Date.now() - startedAt;
    const route = String(req.route?.path || req.path || req.originalUrl || 'unknown');
    recordRequestMetric({
      durationMs,
      method: req.method,
      route,
      statusCode: res.statusCode,
      timestamp: Date.now(),
    });

    const completedTrace = finishRequestTrace(traceCtx, res.statusCode, route);
    const logFields = {
      correlationId: req.correlationId,
      durationMs,
      method: req.method,
      route,
      routeP95Ms: getRouteP95(req.method, route),
      slowestStep: completedTrace.slowestStep,
      spanCount: completedTrace.spans.length,
      statusCode: res.statusCode,
      storeId: req.user?.storeId,
      traceId: completedTrace.traceId,
      userId: req.user?.id,
    };

    if (res.statusCode >= 500 || durationMs >= 1000) {
      logWarn('http.request.slow_or_error', logFields);
    } else {
      logInfo('http.request', logFields);
    }

    return originalEnd(...args);
  }) as Response['end'];

  runInTraceContext(traceCtx, () => next());
};
