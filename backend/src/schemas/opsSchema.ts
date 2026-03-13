import { z } from 'zod';

export const updateOpsRulesSchema = z.object({
  storeId: z.number().int().positive().optional(),
  rules: z.object({
    campaignDraftHours: z.number().int().min(1).max(720).optional(),
    discountApprovalHours: z.number().int().min(1).max(168).optional(),
    followUpEscalationMinutes: z.number().int().min(1).max(1440).optional(),
    leadResponseHours: z.number().int().min(1).max(168).optional(),
    reservationExpiringHours: z.number().int().min(1).max(168).optional(),
    retentionDueHours: z.number().int().min(1).max(720).optional(),
    staleLeadHours: z.number().int().min(1).max(720).optional(),
  }),
});
