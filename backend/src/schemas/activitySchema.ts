import { z } from 'zod';

export const createActivitySchema = z.object({
  customerId: z.number().int().positive('Valid customer ID is required'),
  activityType: z.string().min(1, 'Activity type is required').max(100, 'Activity type is too long'),
  entity: z.string().max(100, 'Entity name is too long').optional(),
  entityId: z.number().int().positive('Valid entity ID is required').optional(),
  description: z.string().max(500, 'Description is too long').optional(),
});

export const customerActivitiesParamsSchema = z.object({
  customerId: z
    .string()
    .regex(/^\d+$/, 'Customer ID must be a valid integer')
    .transform((value) => parseInt(value, 10)),
});

export const activitiesQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 1))
    .refine((val) => val >= 1, { message: 'Page must be at least 1' }),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 20))
    .refine((val) => val >= 1 && val <= 100, { message: 'Limit must be between 1 and 100' }),
  activityType: z.string().optional(),
});
