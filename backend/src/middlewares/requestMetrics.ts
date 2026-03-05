import type { NextFunction, Request, Response } from 'express';

import { recordRequestMetric } from '../services/metricsService';

export const requestMetrics = (req: Request, res: Response, next: NextFunction) => {
  const startedAt = Date.now();
  const originalEnd = res.end.bind(res);

  res.end = ((...args: Parameters<Response['end']>) => {
    const durationMs = Date.now() - startedAt;
    const route = req.route?.path || req.path || req.originalUrl || 'unknown';
    recordRequestMetric({
      durationMs,
      method: req.method,
      route: String(route),
      statusCode: res.statusCode,
      timestamp: Date.now(),
    });
    return originalEnd(...args);
  }) as Response['end'];

  next();
};

