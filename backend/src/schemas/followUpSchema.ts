import { z } from 'zod';

export const createFollowUpSchema = z.object({
  customerId: z.number().int().positive(),
  leadId: z.number().int().positive().optional(),
  assignedToId: z.number().int().positive().optional(),
  followUpDate: z.string().datetime(),
  note: z.string().optional(),
  type: z.string().optional(),
});
