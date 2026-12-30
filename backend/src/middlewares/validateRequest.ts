/* eslint-disable security/detect-object-injection */
import type { Request, Response, NextFunction } from 'express';
import { ZodError, type ZodTypeAny } from 'zod';

import { withSpan } from '../observability/tracer';

type ValidationTarget = 'body' | 'query' | 'params' | 'headers' | 'cookies';

type ZodSchemaGroup = Partial<Record<ValidationTarget, ZodTypeAny>>;

export const validateRequest = (schemas: ZodSchemaGroup) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const valid = await withSpan(
        'middleware.validateRequest',
        { method: req.method },
        async () => {
          for (const key of Object.keys(schemas) as ValidationTarget[]) {
            const schema = schemas[key];
            if (!schema) continue;

            const dataToValidate = req[key];
            const result = schema.safeParse(dataToValidate);

            // Skip validation = empty query objects
            if (key === 'query' && Object.keys(dataToValidate).length === 0) continue;

            if (!result.success) {
              res.status(400).json({
                success: false,
                message: `Validation failed in ${key}`,
                errors: result.error.errors.map((err) => ({
                  path: err.path.join('.'),
                  message: err.message,
                })),
              });
              return false;
            }

            if (key !== 'query') {
              req[key] = result.data;
            }
          }
          return true;
        }
      );
      if (!valid) return;
      return next();
    } catch (err) {
      if (err instanceof ZodError) {
        res.status(400).json({
          success: false,
          message: 'Validation error',
          errors: err.errors.map((err) => ({
            path: err.path.join('.'),
            message: err.message,
          })),
        });
        return;
      } else {
        res.status(500).json({
          message: 'Unexpected error in validation middleware',
          error: (err as Error).message,
        });
        return;
      }
    }
  };
};
