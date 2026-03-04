import { z } from 'zod';

// Customer roles matching Prisma enum
export const customerRoleEnum = z.enum(['CUSTOMER', 'DEALER']);
export const preferredPaymentMethodEnum = z.enum([
  'CREDIT_CARD',
  'DEBIT_CARD',
  'UPI',
  'CASH',
  'NET_BANKING',
  'EMI',
  'OTHER',
]);
export const audienceTypeEnum = z.enum(['ALL', 'EXISTING_CUSTOMERS', 'NEW_LEADS']);

// Inventory types for purchase filters
export const inventoryTypeEnum = z.enum([
  'NEW_PHONE',
  'OLD_PHONE',
  'AIRBUDS',
  'CHARGER',
  'CASE',
  'SCREEN_PROTECTOR',
  'HEADPHONES',
  'SPEAKER',
  'POWER_BANK',
  'CABLE',
  'OTHER_INVENTORY',
]);

// Customer filter schema
export const customerFilterSchema = z.object({
  // Location filters
  cities: z.array(z.string()).optional(),
  states: z.array(z.string()).optional(),
  pinCodes: z.array(z.string()).optional(),
  districts: z.array(z.string()).optional(),

  // Customer attributes
  audienceType: audienceTypeEnum.optional(),
  customerRoles: z.array(customerRoleEnum).optional(),
  preferredPaymentMethods: z.array(preferredPaymentMethodEnum).optional(),
  preferredPaymentBanks: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  hasEmail: z.boolean().optional(),

  // Purchase behavior
  hasPurchased: z.boolean().optional(),
  purchasedAfter: z
    .string()
    .datetime()
    .optional()
    .transform((val) => (val ? new Date(val) : undefined)),
  purchasedBefore: z
    .string()
    .datetime()
    .optional()
    .transform((val) => (val ? new Date(val) : undefined)),
  minTotalSpent: z.number().positive().optional(),
  maxTotalSpent: z.number().positive().optional(),
  purchasedBrands: z.array(z.string()).optional(),
  purchasedCategories: z.array(inventoryTypeEnum).optional(),
  minPurchaseCount: z.number().int().min(0).optional(),
  maxPurchaseCount: z.number().int().min(0).optional(),

  // Engagement
  lastInteractionAfter: z
    .string()
    .datetime()
    .optional()
    .transform((val) => (val ? new Date(val) : undefined)),
  lastInteractionBefore: z
    .string()
    .datetime()
    .optional()
    .transform((val) => (val ? new Date(val) : undefined)),
  hasLead: z.boolean().optional(),
  leadStatuses: z.array(z.string()).optional(),
  leadBrands: z.array(z.string()).optional(),
  leadModels: z.array(z.string()).optional(),
  leadColors: z.array(z.string()).optional(),
  minLeadBudget: z.number().nonnegative().optional(),
  maxLeadBudget: z.number().nonnegative().optional(),
  hasFollowUp: z.boolean().optional(),

  // Campaign history
  excludeCampaignIds: z.array(z.number().int()).optional(),
  receivedCampaignIds: z.array(z.number().int()).optional(),

  // Store association
  storeIds: z.array(z.number().int()).optional(),

  // Limits
  limit: z.number().int().min(1).max(10000).optional().default(1000),
  offset: z.number().int().min(0).optional().default(0),
});

// Preview filter count schema (simpler, no pagination)
export const previewFilterSchema = customerFilterSchema.omit({ limit: true, offset: true });

// Add filter to campaign schema
export const addFilterToCampaignSchema = z.object({
  filter: customerFilterSchema,
  storeId: z.number().int().positive().optional(),
});

// Type exports
export type CustomerFilterInput = z.infer<typeof customerFilterSchema>;
export type PreviewFilterInput = z.infer<typeof previewFilterSchema>;
export type AddFilterToCampaignInput = z.infer<typeof addFilterToCampaignSchema>;
