import { z } from 'zod';

const allowedBuckets = [
  'campaign-media',
  'template-media',
  'old-phone-media',
  'old-phone-documents',
  'customer-identity-documents',
  'user-profile-media',
  'user-identity-documents',
] as const;

const pathSegmentRegex = /^[a-zA-Z0-9/_-]+$/;
const objectPathRegex = /^[a-zA-Z0-9/._-]+$/;

export const createSignedUploadBodySchema = z.object({
  bucket: z.enum(allowedBuckets),
  fileExtension: z
    .string()
    .regex(/^[a-zA-Z0-9.]+$/, 'Invalid file extension')
    .max(10, 'File extension is too long')
    .optional(),
  fileNamePrefix: z
    .string()
    .regex(pathSegmentRegex, 'File name prefix can contain letters, numbers, _ - and / only')
    .max(60, 'File name prefix is too long')
    .optional(),
  folder: z
    .string()
    .regex(pathSegmentRegex, 'Folder can contain letters, numbers, _ - and / only')
    .min(3, 'Folder is required')
    .max(160, 'Folder path is too long'),
});

export const createSignedReadBodySchema = z.object({
  bucket: z.enum(allowedBuckets),
  expiresInSeconds: z
    .number()
    .int()
    .min(60, 'Expiry must be at least 60 seconds')
    .max(2592000, 'Expiry cannot exceed 2592000 seconds')
    .default(300),
  objectPath: z
    .string()
    .regex(objectPathRegex, 'Object path can contain letters, numbers, _, -, . and / only')
    .min(3, 'Object path is required')
    .max(220, 'Object path is too long'),
});
