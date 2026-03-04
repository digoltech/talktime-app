import { z } from 'zod';

export const createCampaignSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title is too long'),
  message: z.string().min(1, 'Message is required').max(2000, 'Message is too long'),
  offerLink: z.string().url('Invalid URL format').nullable().optional(),
  mediaUrl: z.string().url('Invalid media URL format').nullable().optional(),
  mediaType: z.enum(['IMAGE', 'VIDEO', 'AUDIO']).nullable().optional(),
  templateId: z.number().int().positive().optional(),
});

export const campaignParamsSchema = z.object({
  id: z
    .string()
    .regex(/^\d+$/, 'ID must be a valid integer')
    .transform((value) => parseInt(value, 10)),
});

export const getCampaignsQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 1))
    .refine((val) => val >= 1, { message: 'Page must be at least 1' }),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 15))
    .refine((val) => val >= 1 && val <= 100, { message: 'Limit must be between 1 and 100' }),
});

export const addRecipientsSchema = z.object({
  customerIds: z
    .array(z.number().int().positive('Customer ID must be a positive integer'))
    .min(1, 'At least one customer ID is required'),
});

export const updateCampaignSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title is too long').optional(),
  message: z.string().min(1, 'Message is required').max(2000, 'Message is too long').optional(),
  offerLink: z.string().url('Invalid URL format').nullable().optional(),
  mediaUrl: z.string().url('Invalid media URL format').nullable().optional(),
  mediaType: z.enum(['IMAGE', 'VIDEO', 'AUDIO']).nullable().optional(),
});

export const exportCampaignsSchema = z.object({
  format: z.enum(['csv', 'xlsx', 'json']),
  search: z.string().optional(),
  status: z.string().optional(),
  storeId: z.number().int().positive().optional(),
});
