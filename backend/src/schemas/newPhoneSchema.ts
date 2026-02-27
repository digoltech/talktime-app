import { z } from 'zod';

import { CardType, DiscountType, OsType, InventoryType } from '../utils/constants';

export const addNewPhoneBodySchema = z.object({
  brand: z.string().min(1, 'Brand is required').max(50, 'Brand is too long'),
  model: z.string().min(1, 'Model is required').max(50, 'Model is too long'),
  baseRam: z.string().min(1, 'Base RAM is required').max(20, 'Base RAM is too long'),
  baseStorage: z.string().min(1, 'Base Storage is required').max(20, 'Base Storage is too long'),
  baseColor: z.string().min(1, 'Base Color is required').max(50, 'Base Color is too long'),
  basePrice: z.number().positive('Base price must be positive'),
  basePhoto: z
    .string()
    .transform((val) => (val === '' ? undefined : val))
    .optional(),
  discountId: z.number().int().positive('Valid discount ID is required').nullable().optional(),
  discount: z
    .object({
      discountType: z.enum([DiscountType.FLAT, DiscountType.PERCENTAGE], {
        errorMap: () => ({ message: 'Invalid discount type' }),
      }),
      discountCardType: z
        .enum([CardType.VISA, CardType.MASTERCARD, CardType.AMEX, CardType.RUPAY, CardType.OTHER], {
          errorMap: () => ({ message: 'Invalid card type' }),
        })
        .optional(),
      discountDuration: z.number().int().positive('Duration must be a positive integer').optional(),
      companyDiscount: z.number().nonnegative('Company discount must be non-negative').optional(),
      shopDiscount: z.number().nonnegative('Shop discount must be non-negative').optional(),
      applicableTo: z
        .array(z.enum(Object.values(InventoryType) as [string, ...string[]]))
        .default([InventoryType.NEW_PHONE]),
    })
    .optional(),
  totalStock: z.number().int().nonnegative('Total stock must be non-negative').optional(),
  storeId: z.number().int().positive('Valid store ID is required'),
  phoneLink: z
    .string()
    .transform((val) => (val === '' ? undefined : val))
    .optional(),
  spec: z
    .object({
      ram: z.array(z.string().max(20, 'RAM value is too long')).optional(),
      storage: z.array(z.string().max(20, 'Storage value is too long')).optional(),
      photos: z.array(z.string().url('Invalid URL')).optional(),
      colors: z.array(z.string().max(50, 'Color value is too long')).optional(),
      resolution: z.string().max(50, 'Resolution is too long').optional(),
      screenType: z.string().max(50, 'Screen type is too long').optional(),
      screenSize: z.string().max(50, 'Screen size is too long').optional(),
      refreshRate: z.number().int().nonnegative('Refresh rate must be non-negative').optional(),
      os: z.enum([OsType.ANDROID, OsType.IOS]).optional(),
      osVersion: z.string().max(50, 'OS version is too long').optional(),
      battery: z.string().max(50, 'Battery is too long').optional(),
      processor: z.string().max(100, 'Processor is too long').optional(),
      frontCamera: z.string().max(50, 'Front camera is too long').optional(),
      rearCamera: z.string().max(50, 'Rear camera is too long').optional(),
      extraDetails: z.record(z.any()).optional(),
      gamingPhone: z.boolean().optional(),
      companyWarrantyPeriod: z
        .number()
        .int()
        .nonnegative('Warranty period must be non-negative')
        .optional(),
      shopWarrantyPeriod: z
        .number()
        .int()
        .nonnegative('Warranty period must be non-negative')
        .optional(),
    })
    .optional(),
  variants: z
    .array(
      z.object({
        ram: z.string().min(1, 'RAM is required').max(20, 'RAM is too long'),
        storage: z.string().min(1, 'Storage is required').max(20, 'Storage is too long'),
        color: z.string().min(1, 'Color is required').max(50, 'Color is too long'),
        price: z.number().positive('Price must be positive'),
        stock: z.number().int().nonnegative('Stock must be non-negative'),
        stockThreshold: z
          .number()
          .int()
          .nonnegative('Stock threshold must be non-negative')
          .optional(),
        isBase: z.boolean().optional(),
        discountId: z.number().int().positive('Valid discount ID is required').optional(),
      })
    )
    .optional(),
});

export const updateNewPhoneBodySchema = z.object({
  brand: z.string().min(1, 'Brand is required').max(50, 'Brand is too long').optional(),
  model: z.string().min(1, 'Model is required').max(50, 'Model is too long').optional(),
  baseRam: z.string().min(1, 'Base RAM is required').max(20, 'Base RAM is too long').optional(),
  baseStorage: z
    .string()
    .min(1, 'Base Storage is required')
    .max(20, 'Base Storage is too long')
    .optional(),
  baseColor: z
    .string()
    .min(1, 'Base Color is required')
    .max(50, 'Base Color is too long')
    .optional(),
  basePrice: z.number().positive('Base price must be positive').optional(),
  basePhoto: z
    .string()
    .transform((val) => (val === '' ? undefined : val))
    .optional(),
  discountId: z.number().int().positive('Valid discount ID is required').nullable().optional(),
  totalStock: z.number().int().nonnegative('Total stock must be non-negative').optional(),
  storeId: z.number().int().positive('Valid store ID is required').optional(),
  phoneLink: z
    .string()
    .transform((val) => (val === '' ? undefined : val))
    .optional(),
  availability: z.boolean().optional(),
  baseVariantId: z
    .number()
    .int()
    .positive('Valid base variant ID is required')
    .nullable()
    .optional(),
  spec: z
    .object({
      ram: z.array(z.string().max(20, 'RAM value is too long')).optional(),
      storage: z.array(z.string().max(20, 'Storage value is too long')).optional(),
      photos: z.array(z.string().url('Invalid URL')).optional(),
      colors: z.array(z.string().max(50, 'Color value is too long')).optional(),
      resolution: z.string().max(50, 'Resolution is too long').optional(),
      screenType: z.string().max(50, 'Screen type is too long').optional(),
      screenSize: z.string().max(50, 'Screen size is too long').optional(),
      refreshRate: z.number().int().nonnegative('Refresh rate must be non-negative').optional(),
      os: z.enum([OsType.ANDROID, OsType.IOS]).optional(),
      osVersion: z.string().max(50, 'OS version is too long').optional(),
      battery: z.string().max(50, 'Battery is too long').optional(),
      processor: z.string().max(100, 'Processor is too long').optional(),
      frontCamera: z.string().max(50, 'Front camera is too long').optional(),
      rearCamera: z.string().max(50, 'Rear camera is too long').optional(),
      extraDetails: z.record(z.any()).optional(),
      gamingPhone: z.boolean().optional(),
      companyWarrantyPeriod: z
        .number()
        .int()
        .nonnegative('Warranty period must be non-negative')
        .optional(),
      shopWarrantyPeriod: z
        .number()
        .int()
        .nonnegative('Warranty period must be non-negative')
        .optional(),
    })
    .optional(),
  variants: z
    .array(
      z.object({
        id: z.number().int().positive('Valid variant ID is required').optional(),
        ram: z.string().min(1, 'RAM is required').max(20, 'RAM is too long').optional(),
        storage: z.string().min(1, 'Storage is required').max(20, 'Storage is too long').optional(),
        color: z.string().min(1, 'Color is required').max(50, 'Color is too long').optional(),
        price: z.number().positive('Price must be positive').optional(),
        stock: z.number().int().nonnegative('Stock must be non-negative').optional(),
        stockThreshold: z
          .number()
          .int()
          .nonnegative('Stock threshold must be non-negative')
          .optional(),
        isBase: z.boolean().optional(),
        discountId: z
          .number()
          .int()
          .positive('Valid discount ID is required')
          .nullable()
          .optional(),
        isActive: z.boolean().optional(),
      })
    )
    .optional(),
});

export const updateNewPhoneParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const deleteNewPhoneParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const getAllNewPhonesQuerySchema = z.object({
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
  baseColor: z.string().max(50, 'Base Color is too long').optional(),
  storeId: z.string().regex(/^\d+$/, 'Store ID must be a valid integer').optional(),
  availability: z.enum(['true', 'false']).optional(),
});

export const getNewPhoneByIdParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const getLowStockAlertsQuerySchema = z.object({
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
  storeId: z.string().regex(/^\d+$/, 'Store ID must be a valid integer').optional(),
  threshold: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : undefined))
    .refine((val) => val === undefined || (val >= 0 && val <= 100), {
      message: 'Threshold must be between 0 and 100',
    }),
});

export const getBrandCountQuerySchema = z.object({
  storeId: z.string().regex(/^\d+$/, 'Store ID must be a valid integer').optional(),
  availability: z.enum(['true', 'false']).optional(),
});

export const getPhonesByBrandParamsSchema = z.object({
  brand: z.string().min(1, 'Brand is required').max(50, 'Brand is too long'),
});

export const getPhonesByBrandQuerySchema = z.object({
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
  storeId: z.string().regex(/^\d+$/, 'Store ID must be a valid integer').optional(),
  availability: z.enum(['true', 'false']).optional(),
});

export const exportNewPhonesSchema = z.object({
  format: z.enum(['csv', 'xlsx', 'json']),
  search: z.string().max(100, 'Search term is too long').optional(),
  brand: z.string().max(50, 'Brand is too long').optional(),
  model: z.string().max(50, 'Model is too long').optional(),
  baseColor: z.string().max(50, 'Base Color is too long').optional(),
  storeId: z.number().int().positive().optional(),
  availability: z.enum(['true', 'false']).optional(),
  baseRam: z.string().max(20, 'Base RAM is too long').optional(),
  baseStorage: z.string().max(20, 'Base Storage is too long').optional(),
});
