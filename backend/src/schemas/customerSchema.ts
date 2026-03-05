import { z } from 'zod';

import { CustomerRole, PreferredPaymentMethod } from '../utils/constants';

const mediaPathRegex = /^[a-zA-Z0-9/_\-.]+$/;
const mediaReferenceSchema = z.union([
  z.string().url('Invalid media URL'),
  z
    .string()
    .regex(mediaPathRegex, 'Invalid media object path')
    .min(3, 'Media object path is too short'),
]);

export const createCustomerBodySchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name is too long'),
  phoneNumber: z.string().regex(/^\d{10}$/, 'Phone number must be a 10-digit number'),
  email: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.string().email('Invalid email').optional()
  ),
  address: z.string().max(200, 'Address is too long').optional(),
  pinCode: z
    .string()
    .regex(/^\d{6}$/, 'Pin code must be a 6-digit number')
    .optional(),
  district: z.string().max(50, 'District is too long').optional(),
  city: z.string().max(50, 'City is too long').optional(),
  state: z.string().max(50, 'State is too long').optional(),
  country: z.string().max(50, 'Country is too long').optional(),
  role: z.enum([CustomerRole.CUSTOMER, CustomerRole.DEALER]).default(CustomerRole.CUSTOMER),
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
  aadharCardNumber: z.string().max(20, 'Aadhar number is too long').optional(),
  panCardNumber: z.string().max(20, 'PAN number is too long').optional(),
  aadharCardImageUrl: z.array(mediaReferenceSchema).max(3).optional(),
  panCardImageUrl: z.array(mediaReferenceSchema).max(3).optional(),
});

export const updateCustomerBodySchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name is too long').optional(),
  phoneNumber: z
    .string()
    .regex(/^\d{10}$/, 'Phone number must be a 10-digit number')
    .optional(),
  email: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.string().email('Invalid email').optional()
  ),
  address: z.string().max(200, 'Address is too long').nullable().optional(),
  pinCode: z
    .string()
    .regex(/^\d{6}$/, 'Pin code must be a 6-digit number')
    .nullable()
    .optional(),
  district: z.string().max(50, 'District is too long').nullable().optional(),
  city: z.string().max(50, 'City is too long').nullable().optional(),
  state: z.string().max(50, 'State is too long').nullable().optional(),
  country: z.string().max(50, 'Country is too long').nullable().optional(),
  role: z.enum([CustomerRole.CUSTOMER, CustomerRole.DEALER]).optional(),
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
  preferredPaymentBank: z.string().max(100, 'Bank name is too long').nullable().optional(),
  aadharCardNumber: z.string().max(20, 'Aadhar number is too long').nullable().optional(),
  panCardNumber: z.string().max(20, 'PAN number is too long').nullable().optional(),
  aadharCardImageUrl: z
    .array(mediaReferenceSchema)
    .max(3)
    .nullable()
    .optional(),
  panCardImageUrl: z.array(mediaReferenceSchema).max(3).nullable().optional(),
});

export const customerParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const getCustomersQuerySchema = z.object({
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
  search: z.string().max(100, 'Search term is too long').optional(),
  role: z.enum([CustomerRole.CUSTOMER, CustomerRole.DEALER]).optional(),
  city: z.string().max(50, 'City is too long').optional(),
  state: z.string().max(50, 'State is too long').optional(),
  country: z.string().max(50, 'Country is too long').optional(),
  hasOpenLead: z.enum(['true', 'false']).optional(),
  hasWonLead: z.enum(['true', 'false']).optional(),
  hasLostLead: z.enum(['true', 'false']).optional(),
  leadOwnerId: z.string().regex(/^\d+$/, 'Lead owner must be a valid integer').optional(),
  lastActivityBefore: z.string().datetime().optional(),
  inactiveDays: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : undefined))
    .refine((val) => val === undefined || val >= 1, {
      message: 'Inactive days must be at least 1',
    }),
});

export const exportCustomersSchema = z.object({
  format: z.enum(['csv', 'xlsx', 'json']),
  search: z.string().max(100, 'Search term is too long').optional(),
  role: z.enum([CustomerRole.CUSTOMER, CustomerRole.DEALER]).optional(),
  city: z.string().max(50, 'City is too long').optional(),
  state: z.string().max(50, 'State is too long').optional(),
  hasOpenLead: z.boolean().optional(),
  hasWonLead: z.boolean().optional(),
  hasLostLead: z.boolean().optional(),
  leadOwnerId: z.number().int().positive().optional(),
  lastActivityBefore: z.string().datetime().optional(),
  inactiveDays: z.number().int().positive().optional(),
});
