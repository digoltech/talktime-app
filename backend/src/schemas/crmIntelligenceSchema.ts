import { CRMRuleScopeType } from '@prisma/client';
import { z } from 'zod';

const numberRange = z.number().min(-100).max(100);

export const crmRuleWeightsSchema = z.object({
  dataCompletenessBonus: numberRange,
  dataMissingPenalty: numberRange,
  engagementPurchaseBonus: numberRange,
  engagementRepeatBonus: numberRange,
  engagementRecentInteractionBonus: numberRange,
  followUpMissedPenalty: numberRange,
  followUpOverduePenalty: numberRange,
  followUpRecentCompletedBonus: numberRange,
  paymentAlignmentBonus: numberRange,
  recencyFreshBonus: numberRange,
  recencyStalePenalty: numberRange,
  recencyWarmBonus: numberRange,
  statusInterested: numberRange,
  statusNegotiation: numberRange,
  statusPending: numberRange,
  statusWon: numberRange,
});

export const crmRuleThresholdsSchema = z
  .object({
    high: z.number().min(0).max(100),
    low: z.number().min(0).max(100),
    medium: z.number().min(0).max(100),
  })
  .superRefine((value, ctx) => {
    if (!(value.low < value.medium && value.medium < value.high)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Thresholds must satisfy low < medium < high',
      });
    }
  });

export const upsertCRMRuleConfigSchema = z.object({
  scopeType: z.nativeEnum(CRMRuleScopeType),
  storeId: z.number().int().positive().optional(),
  weights: crmRuleWeightsSchema,
  thresholds: crmRuleThresholdsSchema,
});

export const campaignRecommendationPreviewSchema = z.object({
  storeId: z.number().int().positive().optional(),
  campaignContext: z.record(z.unknown()).optional(),
});

export const crmFunnelAnalyticsQuerySchema = z.object({
  storeId: z.coerce.number().int().positive().optional(),
  employeeId: z.coerce.number().int().positive().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  source: z.string().optional(),
  paymentPref: z.string().optional(),
  inventoryType: z.string().optional(),
});

export const crmAnalyticsOverviewQuerySchema = z.object({
  storeId: z.coerce.number().int().positive().optional(),
  employeeId: z.coerce.number().int().positive().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  source: z.string().optional(),
  paymentPref: z.string().optional(),
  leadStage: z.string().optional(),
  templateStatus: z.string().optional(),
});

export const exportCRMAnalyticsBodySchema = z.object({
  format: z.enum(['csv', 'xlsx', 'json']),
  storeId: z.number().int().positive().optional(),
  employeeId: z.number().int().positive().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  source: z.string().optional(),
  paymentPref: z.string().optional(),
  leadStage: z.string().optional(),
  templateStatus: z.string().optional(),
});
