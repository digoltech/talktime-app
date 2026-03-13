import { InventoryType } from '@prisma/client';
import { z } from 'zod';

export const createReservationSchema = z.object({
  customerId: z.number().int().positive(),
  leadId: z.number().int().positive().optional(),
  inventoryType: z.nativeEnum(InventoryType),
  inventoryId: z.number().int().positive(),
  phoneVariantId: z.number().int().positive().optional(),
  reservedUntil: z.string().datetime(),
  note: z.string().max(500).optional(),
});

export const updateReservationStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'EXPIRED', 'CONVERTED', 'CANCELLED']),
  convertedSaleId: z.number().int().positive().optional(),
});

export const createWaitlistSchema = z.object({
  customerId: z.number().int().positive(),
  leadId: z.number().int().positive().optional(),
  inventoryType: z.nativeEnum(InventoryType).optional(),
  brand: z.string().max(120).optional(),
  model: z.string().max(120).optional(),
  budgetMin: z.number().nonnegative().optional(),
  budgetMax: z.number().nonnegative().optional(),
  note: z.string().max(500).optional(),
});

export const updateWaitlistStatusSchema = z.object({
  status: z.enum(['WAITING', 'MATCHED', 'FULFILLED', 'CANCELLED']),
  matchedInventoryType: z.nativeEnum(InventoryType).optional(),
  matchedInventoryId: z.number().int().positive().optional(),
  matchedPhoneVariantId: z.number().int().positive().optional(),
});
