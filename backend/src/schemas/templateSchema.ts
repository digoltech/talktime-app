import { z } from 'zod';

// Template categories matching Prisma enum
export const templateCategoryEnum = z.enum(['MARKETING', 'UTILITY', 'AUTHENTICATION']);
export const templateStatusEnum = z.enum(['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED']);
export const templateTypeEnum = z.enum(['WHATSAPP', 'EMAIL', 'PUSH', 'SMS']);
export const headerTypeEnum = z.enum(['TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT']);

// Button schema for CTA buttons
const buttonSchema = z.object({
  type: z.enum(['URL', 'PHONE', 'QUICK_REPLY']),
  text: z.string().min(1).max(25),
  url: z.string().url().optional(),
  phone: z.string().optional(),
});

// Create template schema
export const createTemplateSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100)
    .regex(/^[a-z0-9_]+$/, 'Name must be lowercase with underscores only (for WhatsApp compatibility)'),
  displayName: z.string().min(1).max(200),
  type: templateTypeEnum.default('WHATSAPP'),
  category: templateCategoryEnum.default('MARKETING'),
  language: z.string().default('en'),
  
  // Content
  headerType: headerTypeEnum.optional(),
  headerContent: z.string().max(1000).optional(),
  bodyContent: z.string().min(1, 'Body content is required').max(4096),
  footerContent: z.string().max(60).optional(),
  
  // Variables
  variables: z.array(z.string()).default([]),
  sampleValues: z.record(z.string()).optional(),
  
  // Buttons
  buttons: z.array(buttonSchema).max(3).optional(),
  
  // Media
  mediaUrl: z.string().url().optional(),
  mediaType: z.enum(['image', 'video', 'document']).optional(),
  
  // Store-specific
  storeId: z.number().int().positive().optional(),
});

// Update template schema
export const updateTemplateSchema = z.object({
  displayName: z.string().min(1).max(200).optional(),
  category: templateCategoryEnum.optional(),
  language: z.string().optional(),
  
  // Content
  headerType: headerTypeEnum.optional().nullable(),
  headerContent: z.string().max(1000).optional().nullable(),
  bodyContent: z.string().min(1).max(4096).optional(),
  footerContent: z.string().max(60).optional().nullable(),
  
  // Variables
  variables: z.array(z.string()).optional(),
  sampleValues: z.record(z.string()).optional().nullable(),
  
  // Buttons
  buttons: z.array(buttonSchema).max(3).optional().nullable(),
  
  // Media
  mediaUrl: z.string().url().optional().nullable(),
  mediaType: z.enum(['image', 'video', 'document']).optional().nullable(),
  
  // Status
  isActive: z.boolean().optional(),
});

// Template params schema
export const templateParamsSchema = z.object({
  id: z.string().transform((val) => parseInt(val, 10)),
});

// Query schema for listing templates
export const getTemplatesQuerySchema = z.object({
  page: z.string().optional().default('1'),
  limit: z.string().optional().default('15'),
  type: templateTypeEnum.optional(),
  category: templateCategoryEnum.optional(),
  status: templateStatusEnum.optional(),
  storeId: z.string().optional(),
  search: z.string().optional(),
  isActive: z.string().optional(),
});

// Submit for approval schema
export const submitForApprovalSchema = z.object({
  whatsappTemplateName: z
    .string()
    .min(1)
    .max(512)
    .regex(
      /^[a-z][a-z0-9_]*$/,
      'WhatsApp template name must start with a letter, contain only lowercase letters, numbers, and underscores'
    ),
});

export const exportTemplatesSchema = z.object({
  format: z.enum(['csv', 'xlsx', 'json']),
  search: z.string().optional(),
  status: templateStatusEnum.optional(),
  storeId: z.number().int().positive().optional(),
});

// Type exports
export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;
export type GetTemplatesQuery = z.infer<typeof getTemplatesQuerySchema>;
export type SubmitForApprovalInput = z.infer<typeof submitForApprovalSchema>;
