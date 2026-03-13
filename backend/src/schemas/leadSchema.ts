import { InventoryType } from '@prisma/client';
import { z } from 'zod';

import { PreferredPaymentMethod } from '../utils/constants';

const leadSources = [
  'WEBSITE_FORM',
  'WHATSAPP_MESSAGE',
  'INSTAGRAM_DM',
  'FACEBOOK_AD',
  'GOOGLE_LEADS',
  'FACEBOOK_META_LEADS',
  'PHONE_CALL',
  'WALK_IN_ENTRY',
  'REFERRAL',
] as const;

const pipelineStages = [
  'NEW_LEAD',
  'CONTACTED',
  'INTERESTED',
  'QUALIFIED',
  'PROPOSAL_SENT',
  'WON',
  'LOST',
] as const;

const purchaseTimelines = [
  'IMMEDIATE',
  'WITHIN_7_DAYS',
  'WITHIN_30_DAYS',
  'WITHIN_90_DAYS',
  'EXPLORING',
  'UNKNOWN',
] as const;

const customerPayloadSchema = z.object({
  name: z.string().min(1, 'Customer name is required'),
  phoneNumber: z.string().min(10, 'Phone number is required'),
  email: z.string().email().optional(),
  address: z.string().optional(),
  pinCode: z.string().optional(),
  district: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().optional(),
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
});

export const createLeadSchema = z.object({
  customerId: z.number().int().positive().optional(),
  customer: customerPayloadSchema.optional(),
  leadSource: z.enum(leadSources),
  pipelineStage: z.enum(pipelineStages).optional(),
  ownerId: z.number().int().positive().optional(),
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
  budgetMin: z.number().nonnegative().optional(),
  budgetMax: z.number().nonnegative().optional(),
  budgetNotes: z.string().max(500).optional(),
  winReason: z.string().max(500).optional(),
  lossReason: z.string().max(500).optional(),
  purchaseTimeline: z.enum(purchaseTimelines).optional(),
  isDecisionMaker: z.boolean().optional(),
  qualificationNotes: z.string().max(1000).optional(),
  nextFollowUp: z.string().datetime().optional(),
}).refine(data => data.customerId || data.customer, {
  message: 'Either customerId or customer details are required',
  path: ['customerId'],
});

export const importLeadsSchema = z.object({
  fileName: z.string().min(1, 'File name is required'),
  contentBase64: z.string().min(1, 'File content is required'),
  importProvider: z.enum(['GENERIC', 'GOOGLE_LEADS', 'FACEBOOK_META_LEADS']).default('GENERIC'),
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
  leadSource: z.enum(leadSources).optional(),
  pipelineStage: z.enum(pipelineStages).optional(),
  ownerId: z.number().int().positive().optional(),
  overdueOnly: z.boolean().optional(),
  unassignedOnly: z.boolean().optional(),
  isDecisionMaker: z.boolean().optional(),
  purchaseTimeline: z.enum(purchaseTimelines).optional(),
  budgetQualified: z.boolean().optional(),
  search: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export const updateLeadSchema = z.object({
  ownerId: z.number().int().positive().nullable().optional(),
  leadSource: z.enum(leadSources).optional(),
  pipelineStage: z.enum(pipelineStages).optional(),
  budgetMin: z.number().nonnegative().nullable().optional(),
  budgetMax: z.number().nonnegative().nullable().optional(),
  budgetNotes: z.string().max(500).nullable().optional(),
  winReason: z.string().max(500).nullable().optional(),
  lossReason: z.string().max(500).nullable().optional(),
  purchaseTimeline: z.enum(purchaseTimelines).nullable().optional(),
  isDecisionMaker: z.boolean().nullable().optional(),
  qualificationNotes: z.string().max(1000).nullable().optional(),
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
    .nullable()
    .optional(),
  preferredPaymentBank: z.string().max(100).nullable().optional(),
  nextFollowUp: z.string().datetime().nullable().optional(),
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

export const addLeadNoteSchema = z.object({
  note: z.string().trim().min(1, 'Note is required').max(1000, 'Note is too long'),
});
