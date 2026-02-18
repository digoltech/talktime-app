import type { Response } from 'express';

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * Send a successful response with data
 */
export const successResponse = <T>(
  res: Response,
  data: T,
  message = 'Success',
  statusCode = 200
): Response => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
};

/**
 * Send an error response
 */
export const errorResponse = (
  res: Response,
  message: string,
  statusCode = 500,
  code?: string,
  errors?: unknown
): Response => {
  return res.status(statusCode).json({
    success: false,
    message,
    code: code || 'ERROR',
    errors: errors || null,
  });
};

/**
 * Send a paginated response with data and pagination metadata
 */
export const paginatedResponse = <T>(
  res: Response,
  data: T[],
  pagination: PaginationMeta,
  message = 'Success'
): Response => {
  return res.status(200).json({
    success: true,
    message,
    data,
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total: pagination.total,
      totalPages: pagination.totalPages,
      hasNext: pagination.page < pagination.totalPages,
      hasPrev: pagination.page > 1,
    },
  });
};

/**
 * Send a created response (201)
 */
export const createdResponse = <T>(
  res: Response,
  data: T,
  message = 'Created successfully'
): Response => {
  return successResponse(res, data, message, 201);
};

/**
 * Send a not found response (404)
 */
export const notFoundResponse = (res: Response, message = 'Resource not found'): Response => {
  return errorResponse(res, message, 404, 'NOT_FOUND');
};

/**
 * Send an unauthorized response (401)
 */
export const unauthorizedResponse = (res: Response, message = 'Unauthorized'): Response => {
  return errorResponse(res, message, 401, 'UNAUTHORIZED');
};

/**
 * Send a forbidden response (403)
 */
export const forbiddenResponse = (res: Response, message = 'Access denied'): Response => {
  return errorResponse(res, message, 403, 'FORBIDDEN');
};

/**
 * Send a bad request response (400)
 */
export const badRequestResponse = (res: Response, message: string, errors?: unknown): Response => {
  return errorResponse(res, message, 400, 'BAD_REQUEST', errors);
};

/**
 * Send a validation error response (400)
 */
export const validationErrorResponse = (res: Response, errors: unknown): Response => {
  return errorResponse(res, 'Validation failed', 400, 'VALIDATION_ERROR', errors);
};

/**
 * Send a conflict response (409)
 */
export const conflictResponse = (res: Response, message = 'Resource already exists'): Response => {
  return errorResponse(res, message, 409, 'CONFLICT');
};
