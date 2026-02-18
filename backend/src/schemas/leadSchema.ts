import { InventoryType } from '@prisma/client';
import { z } from 'zod';

export const createLeadSchema = z.object({
  customerId: z.number().int().positive(),
  inventoryType: z.nativeEnum(InventoryType).optional(),
  inventoryId: z.number().int().positive().optional(),
  phoneVariantId: z.number().int().positive().optional(),
  brand: z.string().optional(),
  model: z.string().optional(),
  color: z.string().optional(),
  note: z.string().optional(),
  nextFollowUp: z.string().datetime().optional(),
});
