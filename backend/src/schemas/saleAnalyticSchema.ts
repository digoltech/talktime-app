import { z } from 'zod';

import { InventoryType } from '../utils/constants';

export const getTotalSalesQuerySchema = z.object({
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be in YYYY-MM-DD format')
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be in YYYY-MM-DD format')
    .optional(),
});

export const getSalesByMonthQuerySchema = z.object({
  year: z
    .string()
    .regex(/^\d{4}$/, 'Year must be a valid 4-digit number')
    .transform((val) => parseInt(val, 10)),
  startMonth: z
    .string()
    .regex(/^\d{1,2}$/, 'Start month must be a number between 1 and 12')
    .transform((val) => parseInt(val, 10))
    .optional()
    .refine((val) => !val || (val >= 1 && val <= 12), {
      message: 'Start month must be between 1 and 12',
    }),
  endMonth: z
    .string()
    .regex(/^\d{1,2}$/, 'End month must be a number between 1 and 12')
    .transform((val) => parseInt(val, 10))
    .optional()
    .refine((val) => !val || (val >= 1 && val <= 12), {
      message: 'End month must be between 1 and 12',
    }),
});

export const getSalesByStoreParamsSchema = z.object({
  storeId: z
    .string()
    .regex(/^\d+$/, 'Store ID must be a valid integer')
    .transform((val) => parseInt(val, 10))
    .optional(),
});

export const getSalesByInventoryQuerySchema = z.object({
  brand: z.string().optional(),
  model: z.string().optional(),
  phoneVariantId: z
    .string()
    .regex(/^\d+$/, 'Phone variant ID must be a valid integer')
    .transform((val) => parseInt(val, 10))
    .optional(),
  inventoryType: z
    .enum([InventoryType.NEW_PHONE, InventoryType.OLD_PHONE, InventoryType.OTHER_INVENTORY])
    .optional(),
});

export const getSalesByEmployeeParamsSchema = z.object({
  employeeId: z
    .string()
    .regex(/^\d+$/, 'Employee ID must be a valid integer')
    .transform((val) => parseInt(val, 10)),
});
