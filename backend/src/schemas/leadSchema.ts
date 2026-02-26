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
