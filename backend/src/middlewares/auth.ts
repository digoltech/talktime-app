import type { NextFunction, Request, Response } from 'express';

import { prisma } from '../configs/database';
import { withSpan } from '../observability/tracer';
import { verifyAccessToken } from '../utils/tokenUtils';

declare module 'express' {
  interface Request {
    user?: {
      id: number;
      role: string;
      storeId: number | null;
    };
  }
}

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  const headerValue = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  const token = headerValue?.startsWith('Bearer ') ? headerValue.split(' ')[1] : null;

  if (!token) {
    res.status(401).json({
      message: 'No auth token provided',
      success: false,
    });
    return;
  }

  try {
    const user = await withSpan('middleware.authenticate', {}, async () => {
      const decoded = verifyAccessToken(token);
      return prisma.user.findUnique({
        where: { id: decoded.userId, isActive: true },
        select: { id: true, role: true, storeId: true },
      });
    });
    if (!user) {
      res.status(401).json({
        message: 'User not found',
        success: false,
      });
      return;
    }
    req.user = { id: user.id, role: user.role, storeId: user.storeId };
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid Token',
      error: error instanceof Error ? error.message : 'Unknown error during authentication',
    });
  }
};

export const authorize =
  (roles: string[]) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({
        message: 'Access denied',
        success: false,
      });
      return;
    }
    next();
  };
