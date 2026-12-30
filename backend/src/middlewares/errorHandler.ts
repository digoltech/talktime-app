import type { NextFunction, Request, Response } from 'express';

import { logError } from '../utils/logger';

interface CustomError extends Error {
  status?: number;
  statusCode?: number;
  code?: string;
  details?: unknown;
}

export const errorHandler = (
  err: CustomError,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const statusCode = err.status || err.statusCode || 500;
  logError('http.error', {
    code: err.code || 'INTERNAL_ERROR',
    correlationId: req.correlationId,
    message: err.message || 'Internal Server Error',
    method: req.method,
    path: req.originalUrl || req.path,
    statusCode,
    userId: req.user?.id,
  });

  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    code: err.code || 'INTERNAL_ERROR',
    errors: err.details || null,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });
};
