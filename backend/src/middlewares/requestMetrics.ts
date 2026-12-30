import type { NextFunction, Request, Response } from 'express';

import { getRouteP95, recordRequestMetric } from '../services/metricsService';
import { logInfo, logWarn } from '../utils/logger';

export const requestMetrics = (req: Request, res: Response, next: NextFunction) => {
  const startedAt = Date.now();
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

    const logFields = {
      correlationId: req.correlationId,
      durationMs,
      method: req.method,
      route,
      routeP95Ms: getRouteP95(req.method, route),
      statusCode: res.statusCode,
      storeId: req.user?.storeId,
      userId: req.user?.id,
    };
    if (res.statusCode >= 500 || durationMs >= 1000) {
      logWarn('http.request.slow_or_error', logFields);
    } else {
      logInfo('http.request', logFields);
    }

    return originalEnd(...args);
  }) as Response['end'];

  next();
};
