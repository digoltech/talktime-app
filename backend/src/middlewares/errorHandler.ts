import type { Request, Response } from 'express';

interface CustomError extends Error {
  status?: number;
  statusCode?: number;
  code?: string;
  details?: unknown;
}

export const errorHandler = (err: CustomError, _req: Request, res: Response): void => {
  console.error('❌ Error:', err.stack || err);

  const statusCode = err.status || err.statusCode || 500;

  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    code: err.code || 'INTERNAL_ERROR',
    errors: err.details || null,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });
};
