import { InventoryType } from '@prisma/client';
import { z } from 'zod';

export const createQuoteSchema = z.object({
  customerId: z.number().int().positive(),
  leadId: z.number().int().positive().optional(),
  saleId: z.number().int().positive().optional(),
  inventoryType: z.nativeEnum(InventoryType).optional(),
  inventoryId: z.number().int().positive().optional(),
  phoneVariantId: z.number().int().positive().optional(),
  title: z.string().max(120).optional(),
  unitPrice: z.number().positive(),
  quantity: z.number().int().positive().max(20).default(1),
  discountAmount: z.number().min(0).default(0),
  paymentMethod: z.string().max(50).optional(),
  validUntil: z.string().datetime().optional(),
  notes: z.string().max(1000).optional(),
});

export const updateQuoteStatusSchema = z.object({
  status: z.enum(['DRAFT', 'SENT', 'VIEWED', 'ACCEPTED', 'EXPIRED', 'CONVERTED']),
  saleId: z.number().int().positive().optional(),
});
