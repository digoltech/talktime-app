import type { ApiEnvelope, RequestOptions } from '@/services/core/types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('Media request failed');

export interface MediaBucketRule {
  publicRead: boolean;
  maxSizeBytes: number;
  folderPrefixes: readonly string[];
}

/**
 * Mirrors backend/src/services/supabaseMediaService.ts bucket/folder rules and
 * Supabase Storage bucket file size limits.
 */
export const MEDIA_BUCKET_RULES = {
  'campaign-media': {
    folderPrefixes: ['crm/campaigns'],
    maxSizeBytes: 5 * 1024 * 1024,
    publicRead: true,
  },
  'customer-identity-documents': {
    folderPrefixes: ['customers/aadhar', 'customers/pan'],
    maxSizeBytes: 10 * 1024 * 1024,
    publicRead: false,
  },
  'exports-files': {
    folderPrefixes: ['exports'],
    maxSizeBytes: 20 * 1024 * 1024,
    publicRead: false,
  },
  'old-phone-documents': {
    folderPrefixes: ['old-phones/documents'],
    maxSizeBytes: 10 * 1024 * 1024,
    publicRead: false,
  },
  'old-phone-media': {
    folderPrefixes: ['old-phones/photos'],
    maxSizeBytes: 5 * 1024 * 1024,
    publicRead: true,
  },
  'template-media': {
    folderPrefixes: ['crm/templates'],
    maxSizeBytes: 5 * 1024 * 1024,
    publicRead: true,
  },
  'user-identity-documents': {
    folderPrefixes: ['users/aadhar', 'users/pan'],
    maxSizeBytes: 10 * 1024 * 1024,
    publicRead: false,
  },
  'user-profile-media': {
    folderPrefixes: ['users/profile-pictures'],
    maxSizeBytes: 5 * 1024 * 1024,
    publicRead: true,
  },
} as const satisfies Record<string, MediaBucketRule>;

export type MediaBucket = keyof typeof MEDIA_BUCKET_RULES;

export interface SignUploadRequest {
  folder: string;
  bucket: MediaBucket;
  fileExtension?: string;
  fileNamePrefix?: string;
}

export interface SignUploadResponse {
  token?: string;
  objectPath: string;
  bucket: MediaBucket;
  isPublicBucket: boolean;
  signedUploadUrl: string;
  publicUrl: string | null;
}

export interface SignReadRequest {
  objectPath: string;
  bucket: MediaBucket;
  expiresInSeconds?: number;
}

export interface SignReadResponse {
  signedUrl: string;
  objectPath: string;
  bucket: MediaBucket;
  expiresInSeconds: number;
}

const mediaService = {
  signRead: (payload: SignReadRequest, options?: RequestOptions) =>
    crud.post<ApiEnvelope<SignReadResponse>, SignReadRequest>('/media/read/sign', payload, undefined, {
      ...(options || {}),
      context: { action: 'Failed to create signed read URL', endpoint: '/media/read/sign' },
    }),
  signUpload: (payload: SignUploadRequest, options?: RequestOptions) =>
    crud.post<ApiEnvelope<SignUploadResponse>, SignUploadRequest>('/media/upload/sign', payload, undefined, {
      ...(options || {}),
      context: { action: 'Failed to create signed upload URL', endpoint: '/media/upload/sign' },
    }),
};

export default mediaService;
