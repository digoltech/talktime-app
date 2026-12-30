import type { Request, Response } from 'express';

export interface ScopedStoreResult {
  allowed: boolean;
  storeId?: number;
}

/**
 * Clamp pagination inputs safely across list endpoints.
 */
export const parsePagination = (
  pageRaw: unknown,
  limitRaw: unknown,
  defaultLimit = 15,
  maxLimit = 100
): { page: number; limit: number; skip: number } => {
  const parsedPage = Number.parseInt(String(pageRaw ?? '1'), 10);
  const parsedLimit = Number.parseInt(String(limitRaw ?? String(defaultLimit)), 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const limit = Math.min(
    Math.max(Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : defaultLimit, 1),
    maxLimit
  );
  return { page, limit, skip: (page - 1) * limit };
};

/**
 * Enforce store-level isolation for authenticated non-ADMIN staff.
 * Returns { allowed: false } after sending 403 if the user lacks a store or targets another store.
 */
export const resolveScopedStoreId = (
  req: Request,
  res: Response,
  requestedStoreId?: unknown
): ScopedStoreResult => {
  const hasExplicitStore =
    requestedStoreId !== undefined &&
    requestedStoreId !== null &&
    String(requestedStoreId).trim() !== '';
  const explicitNum = hasExplicitStore ? Number(requestedStoreId) : undefined;

  if (!req.user) {
    return {
      allowed: true,
      storeId: explicitNum && Number.isFinite(explicitNum) ? explicitNum : undefined,
    };
  }

  if (req.user.role === 'ADMIN') {
    return {
      allowed: true,
      storeId: explicitNum && Number.isFinite(explicitNum) ? explicitNum : undefined,
    };
  }

  if (!req.user.storeId) {
    res.status(403).json({
      success: false,
      message: 'Access denied: user has no assigned store',
    });
    return { allowed: false };
  }

  if (hasExplicitStore && Number.isFinite(explicitNum) && explicitNum !== req.user.storeId) {
    res.status(403).json({
      success: false,
      message: 'Access denied: cross-store access is not permitted',
    });
    return { allowed: false };
  }

  return { allowed: true, storeId: req.user.storeId };
};

/**
 * Ensure authenticated non-ADMIN staff can only read/modify records belonging to their store.
 */
export const ensureRecordStoreAccess = (
  req: Request,
  res: Response,
  recordStoreId: number | null | undefined
): boolean => {
  if (!req.user || req.user.role === 'ADMIN') return true;
  if (!req.user.storeId || (recordStoreId != null && recordStoreId !== req.user.storeId)) {
    res.status(403).json({
      success: false,
      message: 'Access denied: record belongs to another store',
    });
    return false;
  }
  return true;
};
