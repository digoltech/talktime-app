// schemas/oldPhoneSchema.ts

import { z } from 'zod';

import { PurchaseStatus } from '../utils/constants';

const mediaPathRegex = /^[a-zA-Z0-9/_\-.]+$/;
const mediaReferenceSchema = z.union([
  z.string().url('Invalid URL'),
  z
    .string()
    .regex(mediaPathRegex, 'Invalid media object path')
    .min(3, 'Media object path is too short'),
]);

export const addOldPhoneBodySchema = z.object({
  imei: z.string().max(15, 'IMEI is too long'),
  brand: z.string().min(1, 'Brand is required').max(50, 'Brand is too long'),
  model: z.string().min(1, 'Model is required').max(50, 'Model is too long'),
  color: z.string().min(1, 'Color is required').max(50, 'Color is too long').optional(),
  storage: z.string().min(1, 'Storage is required').max(20, 'Storage is too long').optional(),
  ram: z.string().min(1, 'RAM is required').max(20, 'RAM is too long').optional(),
  condition: z.string().max(50, 'Condition is too long').optional(),
  photos: z.array(z.string().url('Invalid URL')).default([]),
  cashifyForm1: z.record(z.any()).optional(),
  cashifyForm2: z.record(z.any()).optional(),
  cashifyForm3: z.record(z.any()).optional(),
  cashifyForm4: z.record(z.any()).optional(),
  cashifyPrice: z.number().nonnegative('Cashify price must be non-negative').optional(),
  customerId: z.number().int().positive('Valid customer ID is required').optional(),
  accessories: z.record(z.any()).optional(),
  basePrice: z.number().positive('Base price must be positive').optional(),
  purchaseReceipt: mediaReferenceSchema.optional(),
  paymentProof: mediaReferenceSchema.optional(),
  storeId: z.number().int().positive('Valid store ID is required'),
  comment: z.string().max(500, 'Comment is too long').optional(),
});

export const updateOldPhoneBodySchema = z.object({
  imei: z.string().max(15, 'IMEI is too long').optional(),
  brand: z.string().min(1, 'Brand is required').max(50, 'Brand is too long').optional(),
  model: z.string().min(1, 'Model is required').max(50, 'Model is too long').optional(),
  color: z.string().min(1, 'Color is required').max(50, 'Color is too long').optional(),
  storage: z.string().min(1, 'Storage is required').max(20, 'Storage is too long').optional(),
  ram: z.string().min(1, 'RAM is required').max(20, 'RAM is too long').optional(),
  condition: z.string().max(50, 'Condition is too long').optional(),
  photos: z.array(z.string().url('Invalid URL')).optional(),
  cashifyForm1: z.record(z.any()).optional(),
  cashifyForm2: z.record(z.any()).optional(),
  cashifyForm3: z.record(z.any()).optional(),
  cashifyForm4: z.record(z.any()).optional(),
  cashifyPrice: z.number().nonnegative('Cashify price must be non-negative').optional(),
  customerId: z.number().int().positive('Valid customer ID is required').nullable().optional(),
  accessories: z.record(z.any()).optional(),
  basePrice: z.number().positive('Base price must be positive').optional(),
  purchaseReceipt: mediaReferenceSchema.optional(),
  paymentProof: mediaReferenceSchema.optional(),
  storeId: z.number().int().positive('Valid store ID is required').optional(),
  comment: z.string().max(500, 'Comment is too long').optional(),
});

export const assignPriceBodySchema = z.object({
  pricingMin: z.number().nonnegative('Pricing min must be non-negative'),
  pricingMax: z.number().nonnegative('Pricing max must be non-negative'),
  comment: z.string().max(500, 'Comment is too long').optional(),
});

export const finalizePurchaseBodySchema = z.object({
  status: z.enum([PurchaseStatus.APPROVED, PurchaseStatus.REJECTED], {
    errorMap: () => ({ message: 'Invalid purchase status' }),
  }),
  finalPurchasePrice: z.number().positive('Final purchase price must be positive').optional(),
  customerId: z.number().int().positive('Valid customer ID is required').optional(),
  comment: z.string().max(500, 'Comment is too long').optional(),
});

export const updatePricingBodySchema = z.object({
  pricingMin: z.number().nonnegative('Pricing min must be non-negative').optional(),
  pricingMax: z.number().nonnegative('Pricing max must be non-negative').optional(),
  finalPurchasePrice: z.number().positive('Final purchase price must be positive').optional(),
  basePrice: z.number().positive('Base price must be positive').optional(),
  cashifyPrice: z.number().nonnegative('Cashify price must be non-negative').optional(),
});

export const updateOldPhoneParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const assignPriceParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const finalizePurchaseParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const updatePricingParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const deleteOldPhoneParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const getAllOldPhonesQuerySchema = z.object({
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
  brand: z.string().max(50, 'Brand is too long').optional(),
  model: z.string().max(50, 'Model is too long').optional(),
  color: z.string().max(50, 'Color is too long').optional(),
  storage: z.string().max(20, 'Storage is too long').optional(),
  ram: z.string().max(20, 'RAM is too long').optional(),
  storeId: z.string().regex(/^\d+$/, 'Store ID must be a valid integer').optional(),
  purchaseStatus: z.enum(Object.values(PurchaseStatus) as [string, ...string[]]).optional(),
  pricingStatus: z.enum(['PENDING', 'PRICED']).optional(),
  isPurchased: z.enum(['true', 'false']).optional(),
  condition: z.string().max(50, 'Condition is too long').optional(),
});

export const getOldPhoneByIdParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const getTotalPurchasesByDateQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
    .optional(),
  storeId: z.string().regex(/^\d+$/, 'Store ID must be a valid integer').optional(),
});

export const getTotalPurchasesByDateRangeQuerySchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be in YYYY-MM-DD format'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be in YYYY-MM-DD format'),
  storeId: z.string().regex(/^\d+$/, 'Store ID must be a valid integer').optional(),
});

export const getPurchaseStatusCountsQuerySchema = z.object({
  storeId: z.string().regex(/^\d+$/, 'Store ID must be a valid integer').optional(),
});

export const exportOldPhonesSchema = z.object({
  format: z.enum(['csv', 'xlsx', 'json']),
  search: z.string().max(100, 'Search term is too long').optional(),
  brand: z.string().max(50, 'Brand is too long').optional(),
  model: z.string().max(50, 'Model is too long').optional(),
  color: z.string().max(50, 'Color is too long').optional(),
  storage: z.string().max(20, 'Storage is too long').optional(),
  ram: z.string().max(20, 'RAM is too long').optional(),
  storeId: z.number().int().positive().optional(),
  purchaseStatus: z.string().optional(),
  pricingStatus: z.enum(['PENDING', 'PRICED']).optional(),
  isPurchased: z.enum(['true', 'false']).optional(),
  condition: z.string().max(50, 'Condition is too long').optional(),
});
