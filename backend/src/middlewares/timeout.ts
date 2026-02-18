import type { Request, Response, NextFunction } from 'express';

const DEFAULT_TIMEOUT_MS = 30000; // 30 seconds

export const timeout = (ms: number = DEFAULT_TIMEOUT_MS) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const timeoutId = setTimeout(() => {
      if (!res.headersSent) {
        res.status(408).json({
          success: false,
          message: 'Request timeout',
          code: 'REQUEST_TIMEOUT',
        });
      }
    }, ms);

    res.on('finish', () => clearTimeout(timeoutId));
    res.on('close', () => clearTimeout(timeoutId));

    next();
  };
};

// Pre-configured timeout middlewares
export const defaultTimeout = timeout(30000); // 30s for regular requests
export const uploadTimeout = timeout(120000); // 2min for file uploads
export const longRunningTimeout = timeout(60000); // 60s for reports/analytics
