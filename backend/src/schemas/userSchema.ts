import { z } from 'zod';

const mediaPathRegex = /^[a-zA-Z0-9/_\-.]+$/;
const mediaReferenceSchema = z.union([
  z.string().url('Invalid media URL'),
  z
    .string()
    .regex(mediaPathRegex, 'Invalid media object path')
    .min(3, 'Media object path is too short'),
]);

export const addUserBodySchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name is too long'),
  email: z.string().email('Invalid email address'),
  phoneNumber: z.string().regex(/^\d{10}$/, 'Phone number must be 10 digits'),
  role: z.enum(['EMPLOYEE', 'ADMIN', 'STORE_MANAGER'], {
    errorMap: () => ({ message: 'Role must be EMPLOYEE or ADMIN or STORE_MANAGER' }),
  }),
  storeId: z.number().int().positive().optional().nullable(),
  address: z.string().max(255, 'Address is too long').optional(),
  city: z.string().max(100, 'City is too long').optional(),
  state: z.string().max(100, 'State is too long').optional(),
  pinCode: z
    .string()
    .regex(/^\d{6}$/, 'Pin code must be 6 digits')
    .optional(),
  dateOfBirth: z.string().datetime({ message: 'Invalid date format' }).optional(),
  aadharNumber: z
    .string()
    .regex(/^\d{12}$/, 'Aadhar number must be 12 digits')
    .optional(),
  panCardNumber: z
    .string()
    .regex(/^[A-Z]{5}\d{4}[A-Z]$/, 'Invalid PAN number')
    .optional(),
  profilePicture: mediaReferenceSchema.optional(),
  panCardImage: mediaReferenceSchema.optional(),
  aadharImage: z
    .array(mediaReferenceSchema)
    .max(2, 'Maximum 2 Aadhar images allowed')
    .optional()
    .nullable(),
});

export const updateUserBodySchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name is too long').optional(),
  email: z.string().email('Invalid email address').optional(),
  phoneNumber: z
    .string()
    .regex(/^\d{10}$/, 'Phone number must be 10 digits')
    .optional(),
  role: z.enum(['EMPLOYEE', 'ADMIN', 'STORE_MANAGER']).optional(),
  storeId: z.number().int().positive('Invalid store ID').nullable().optional(),
  address: z.string().max(255, 'Address is too long').optional(),
  city: z.string().max(100, 'City is too long').optional(),
  state: z.string().max(100, 'State is too long').optional(),
  pinCode: z
    .string()
    .regex(/^\d{6}$/, 'Pin code must be 6 digits')
    .optional(),
  aadharNumber: z
    .string()
    .regex(/^\d{12}$/, 'Aadhar number must be 12 digits')
    .optional(),
  panCardNumber: z
    .string()
    .regex(/^[A-Z]{5}\d{4}[A-Z]$/, 'Invalid PAN number')
    .optional(),
  profilePicture: mediaReferenceSchema.optional(),
  panCardImage: mediaReferenceSchema.optional(),
  aadharImage: z
    .array(mediaReferenceSchema)
    .max(2, 'Maximum 2 Aadhar images allowed')
    .optional()
    .nullable(),
  dateOfBirth: z.string().datetime({ message: 'Invalid date format' }).optional(),
  isActive: z.boolean().optional(),
});

export const updateUserParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

// Self-update schema — employees can update their own profile
export const updateMyProfileBodySchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name is too long').optional(),
  address: z.string().max(255, 'Address is too long').optional(),
  city: z.string().max(100, 'City is too long').optional(),
  state: z.string().max(100, 'State is too long').optional(),
  pinCode: z
    .string()
    .regex(/^\d{6}$/, 'Pin code must be 6 digits')
    .optional(),
  dateOfBirth: z.string().datetime({ message: 'Invalid date format' }).optional(),
  // profilePicture may be a URL or a base64 data URI
  profilePicture: z.string().optional(),
});

export const deleteUserParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const getAllUsersQuerySchema = z
  .object({
    page: z.string().optional(),
    limit: z.string().optional(),
    search: z.string().optional(),
    role: z.enum(['EMPLOYEE', 'ADMIN', 'STORE_MANAGER']).optional(),
    storeId: z.string().optional(),
    storeName: z.string().max(100, 'Store name is too long').optional(),
  })
  .strict();

export const getUserByIdParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const getUserByStoreQuerySchema = z.object({
  storeId: z.string().regex(/^\d+$/, 'ID must be a valid integer').optional(),
  storeName: z.string().max(100, 'Store name is too long').optional(),
  page: z
    .string()
    .optional()
    .transform((val) => (val ? Number(val) : 1))
    .refine((val) => val >= 1, { message: 'Page must be at least 1' }),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? Number(val) : 10))
    .refine((val) => val >= 1 && val <= 50, { message: 'Limit must be between 1 and 50' }),
});

export const getUserByStoreIdParamsSchema = z.object({
  id: z.string().regex(/^\d+$/, 'ID must be a valid integer'),
});

export const exportUsersSchema = z.object({
  format: z.enum(['csv', 'xlsx', 'json']),
  search: z.string().optional(),
  role: z.enum(['EMPLOYEE', 'ADMIN', 'STORE_MANAGER']).optional(),
  storeId: z.number().int().positive().optional(),
});
