import { z } from 'zod';

export const addStoreBodySchema = z.object({
  name: z.string().min(1, 'Store name is required').max(100, 'Store name is too long'),
  address: z.string().max(500, 'Address is too long').optional(),
  city: z.string().max(100, 'City is too long').optional(),
  pinCode: z
    .string()
    .regex(/^\d{6}$/, 'Pin code must be 6 digits')
    .optional(),
  state: z.string().max(100, 'State is too long').optional(),
  googleMapsLink: z
    .string()
    .url('Invalid URL format for Google Maps')
    .max(500, 'Google Maps URL is too long')
    .optional(),
  whatsappLink: z
    .string()
    .url('Invalid URL format for WhatsApp')
    .max(500, 'WhatsApp link is too long')
    .optional(),
});

export const updateStoreBodySchema = z.object({
  name: z.string().min(1, 'Store name is required').max(100, 'Store name is too long').optional(),
  address: z.string().max(255, 'Address is too long').optional(),
  city: z.string().max(100, 'City is too long').optional(),
  pinCode: z
    .string()
    .regex(/^\d{6}$/, 'Pin code must be 6 digits')
    .optional(),
  state: z.string().max(100, 'State is too long').optional(),
  googleMapsLink: z
    .string()
    .url('Invalid URL format for Google Maps')
    .max(500, 'Google Maps URL is too long')
    .optional(),
  whatsappLink: z
    .string()
    .url('Invalid URL format for WhatsApp')
    .max(500, 'WhatsApp link is too long')
    .optional(),
});

export const updateStoreParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const deleteStoreParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const getAllStoresQuerySchema = z
  .object({
    page: z.string().optional(),
    limit: z.string().optional(),
    search: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
  })
  .strict();

export const getStoreByIdParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const exportStoresSchema = z.object({
  format: z.enum(['csv', 'xlsx', 'json']),
  search: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
});
