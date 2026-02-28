import { InventoryType } from '@prisma/client';
import { z } from 'zod';

import { PreferredPaymentMethod } from '../utils/constants';

export const createLeadSchema = z.object({
  customerId: z.number().int().positive(),
  inventoryType: z.nativeEnum(InventoryType).optional(),
  inventoryId: z.number().int().positive().optional(),
  phoneVariantId: z.number().int().positive().optional(),
  brand: z.string().optional(),
  model: z.string().optional(),
  color: z.string().optional(),
  note: z.string().optional(),
  preferredPaymentMethod: z
    .enum([
      PreferredPaymentMethod.CREDIT_CARD,
      PreferredPaymentMethod.DEBIT_CARD,
      PreferredPaymentMethod.UPI,
      PreferredPaymentMethod.CASH,
      PreferredPaymentMethod.NET_BANKING,
      PreferredPaymentMethod.EMI,
      PreferredPaymentMethod.OTHER,
    ])
    .optional(),
  preferredPaymentBank: z.string().max(100, 'Bank name is too long').optional(),
  nextFollowUp: z.string().datetime().optional(),
});

export const importLeadsSchema = z.object({
  fileName: z.string().min(1, 'File name is required'),
  contentBase64: z.string().min(1, 'File content is required'),
});

export const exportLeadsSchema = z.object({
  format: z.enum(['csv', 'xlsx', 'json']),
  status: z.string().optional(),
  inventoryType: z.nativeEnum(InventoryType).optional(),
  storeId: z.number().int().positive().optional(),
  preferredPaymentMethod: z
    .enum([
      PreferredPaymentMethod.CREDIT_CARD,
      PreferredPaymentMethod.DEBIT_CARD,
      PreferredPaymentMethod.UPI,
      PreferredPaymentMethod.CASH,
      PreferredPaymentMethod.NET_BANKING,
      PreferredPaymentMethod.EMI,
      PreferredPaymentMethod.OTHER,
    ])
    .optional(),
  followUpDue: z.boolean().optional(),
  search: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export const recomputeLeadScoresBatchSchema = z.object({
  storeId: z.number().int().positive().optional(),
  status: z.string().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  limit: z.number().int().min(1).max(1000).optional(),
});

export const actOnRecommendationSchema = z.object({
  action: z.enum(['CREATE_TASK', 'DISMISS']),
  note: z.string().max(500).optional(),
  dueDate: z.string().datetime().optional(),
  assigneeId: z.number().int().positive().optional(),
  storeId: z.number().int().positive().optional(),
});
