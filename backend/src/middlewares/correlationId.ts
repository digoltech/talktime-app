import { randomUUID } from 'crypto';

import type { Request, Response, NextFunction } from 'express';

declare module 'express' {
  interface Request {
    correlationId?: string;
  }
}

export const correlationId = (req: Request, res: Response, next: NextFunction): void => {
  const id = (req.headers['x-correlation-id'] as string) || randomUUID();
  req.correlationId = id;
  res.setHeader('X-Correlation-ID', id);
  next();
};
