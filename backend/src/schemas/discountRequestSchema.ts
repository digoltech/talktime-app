// schemas/discountRequestSchema.ts

import { z } from 'zod';

import { DiscountStatus, InventoryType } from '../utils/constants';

export const addDiscountRequestBodySchema = z.object({
  inventoryType: z.enum(Object.values(InventoryType) as [string, ...string[]], {
    errorMap: () => ({ message: 'Invalid inventory type' }),
  }),
  inventoryId: z.number().int().positive('Valid inventory ID is required'),
  discountId: z.number().int().positive('Valid discount ID is required').optional(),
  customerName: z.string().max(100, 'Customer name is too long').optional(),
  originalPrice: z.number().positive('Original price must be positive'),
  requestedPrice: z.number().positive('Requested price must be positive'),
  phoneVariantId: z.number().int().positive('Valid phone variant ID is required').optional(),
  storeId: z.number().int().positive('Valid store ID is required'),
});

export const updateDiscountRequestBodySchema = z.object({
  inventoryType: z
    .enum(Object.values(InventoryType) as [string, ...string[]], {
      errorMap: () => ({ message: 'Invalid inventory type' }),
    })
    .optional(),
  inventoryId: z.number().int().positive('Valid inventory ID is required').optional(),
  discountId: z.number().int().positive('Valid discount ID is required').nullable().optional(),
  customerName: z.string().max(100, 'Customer name is too long').optional(),
  originalPrice: z.number().positive('Original price must be positive').optional(),
  requestedPrice: z.number().positive('Requested price must be positive').optional(),
  phoneVariantId: z
    .number()
    .int()
    .positive('Valid phone variant ID is required')
    .nullable()
    .optional(),
  storeId: z.number().int().positive('Valid store ID is required').optional(),
});

export const reviewDiscountRequestBodySchema = z.object({
  status: z.enum([DiscountStatus.APPROVED, DiscountStatus.REJECTED, DiscountStatus.MODIFIED], {
    errorMap: () => ({ message: 'Invalid discount status' }),
  }),
  modifiedPrice: z.number().positive('Modified price must be positive').optional(),
  adminComment: z.string().max(500, 'Admin comment is too long').optional(),
});

export const updateDiscountRequestParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const reviewDiscountRequestParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const deleteDiscountRequestParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const getAllDiscountRequestsQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 1))
    .refine((val) => val >= 1, { message: 'Page must be at least 1' }),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 15))
    .refine((val) => val >= 1 && val <= 100, { message: 'Limit must be between 1 and 100' }),
  search: z.string().max(100, 'Search term is too long').optional(),
  inventoryType: z.string().optional(),
  status: z.string().optional(),
  storeId: z.string().regex(/^\d+$/, 'Store ID must be a valid integer').optional(),
  employeeId: z.string().regex(/^\d+$/, 'Employee ID must be a valid integer').optional(),
  isActive: z.enum(['true', 'false']).optional(),
});

export const getDiscountRequestByIdParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});
