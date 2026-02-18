import { z } from 'zod';

export const addStoreSchema = z.object({
  address: z.string().max(500, 'Address is too long').optional(),
  city: z.string().max(100, 'City is too long').optional(),
  name: z.string().min(1, 'Store name is required').max(100, 'Store name is too long'),
  pinCode: z
    .string()
    .regex(/^\d{6}$/, 'Pin code must be 6 digits')
    .optional(),
  state: z.string().max(100, 'State is too long').optional(),
  googleMapsLink: z.string().url('Invalid Google Maps link').optional(),
  whatsappLink: z.string().url('Invalid WhatsApp link').optional(),
});
