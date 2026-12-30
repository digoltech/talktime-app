import { createClient } from '@supabase/supabase-js';

import { envConfig } from '../configs/env';
import { getCircuitBreaker } from '../utils/circuitBreaker';

const supabaseBreaker = getCircuitBreaker('supabase-storage', {
  callTimeoutMs: 12_000,
  failureThreshold: 4,
  resetTimeoutMs: 30_000,
});

interface BucketRule {
  folderPrefixes: string[];
  publicRead: boolean;
}

const MEDIA_BUCKET_RULES = {
  'campaign-media': { folderPrefixes: ['crm/campaigns'], publicRead: true },
  'customer-identity-documents': {
    folderPrefixes: ['customers/aadhar', 'customers/pan'],
    publicRead: false,
  },
  'exports-files': { folderPrefixes: ['exports'], publicRead: false },
  'old-phone-documents': { folderPrefixes: ['old-phones/documents'], publicRead: false },
  'old-phone-media': { folderPrefixes: ['old-phones/photos'], publicRead: true },
  'template-media': { folderPrefixes: ['crm/templates'], publicRead: true },
  'user-identity-documents': { folderPrefixes: ['users/aadhar', 'users/pan'], publicRead: false },
  'user-profile-media': { folderPrefixes: ['users/profile-pictures'], publicRead: true },
} as const satisfies Record<string, BucketRule>;

type AllowedBucket = keyof typeof MEDIA_BUCKET_RULES;

interface CreateUploadInput {
  bucket: AllowedBucket;
  fileExtension?: string;
  fileNamePrefix?: string;
  folder: string;
}

interface CreateReadInput {
  bucket: AllowedBucket;
  expiresInSeconds: number;
  objectPath: string;
}

const supabase = createClient(envConfig.SUPABASE_URL, envConfig.SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
  },
});

const randomId = () => Math.random().toString(36).slice(2, 10);

const sanitizeSegment = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/._-]+/g, '-')
    .replace(/\/+/g, '/')
    .replace(/^-+|-+$/g, '') || 'file';

const normalizeExtension = (value?: string) => {
  const cleaned = (value || 'jpg')
    .trim()
    .toLowerCase()
    .replace(/^\./, '')
    .replace(/[^a-z0-9]+/g, '');
  return cleaned || 'jpg';
};

const normalizePath = (value: string) =>
  value
    .split('/')
    .map((segment) => sanitizeSegment(segment))
    .join('/');

const isFolderAllowed = (folder: string, allowedPrefixes: string[]) =>
  allowedPrefixes.some((prefix) => folder === prefix || folder.startsWith(`${prefix}/`));

const getBucketRule = (bucket: AllowedBucket): BucketRule => {
  switch (bucket) {
    case 'campaign-media':
      return MEDIA_BUCKET_RULES['campaign-media'];
    case 'customer-identity-documents':
      return MEDIA_BUCKET_RULES['customer-identity-documents'];
    case 'exports-files':
      return MEDIA_BUCKET_RULES['exports-files'];
    case 'old-phone-documents':
      return MEDIA_BUCKET_RULES['old-phone-documents'];
    case 'old-phone-media':
      return MEDIA_BUCKET_RULES['old-phone-media'];
    case 'template-media':
      return MEDIA_BUCKET_RULES['template-media'];
    case 'user-identity-documents':
      return MEDIA_BUCKET_RULES['user-identity-documents'];
    case 'user-profile-media':
      return MEDIA_BUCKET_RULES['user-profile-media'];
    default:
      throw new Error('Unsupported bucket');
  }
};

const toAbsoluteUrl = (urlOrPath: string) =>
  urlOrPath.startsWith('http') ? urlOrPath : `${envConfig.SUPABASE_URL}${urlOrPath}`;

const extractObjectPathFromSupabaseUrl = (value: string, bucket: AllowedBucket): string | null => {
  if (!value.startsWith('http://') && !value.startsWith('https://')) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }

  const prefixes = [
    `/storage/v1/object/public/${bucket}/`,
    `/storage/v1/object/sign/${bucket}/`,
    `/storage/v1/object/${bucket}/`,
  ];

  for (const prefix of prefixes) {
    if (parsed.pathname.startsWith(prefix)) {
      const rawPath = parsed.pathname.slice(prefix.length);
      return normalizePath(decodeURIComponent(rawPath));
    }
  }

  return null;
};

const toAllowedObjectPath = (value: string, bucket: AllowedBucket) => {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const rule = getBucketRule(bucket);
  const extracted = extractObjectPathFromSupabaseUrl(trimmed, bucket);
  const candidatePath = extracted || normalizePath(trimmed);

  if (!isFolderAllowed(candidatePath, rule.folderPrefixes)) {
    return null;
  }

  return candidatePath;
};

export const createSignedUploadUrl = async ({
  bucket,
  fileExtension,
  fileNamePrefix = 'upload',
  folder,
}: CreateUploadInput) => {
  const safeFolder = normalizePath(folder);
  const rule = getBucketRule(bucket);

  if (!isFolderAllowed(safeFolder, rule.folderPrefixes)) {
    throw new Error('Folder path is not allowed for the selected bucket');
  }

  const extension = normalizeExtension(fileExtension);
  const safePrefix = sanitizeSegment(fileNamePrefix);
  const objectPath = `${safeFolder}/${safePrefix}-${Date.now()}-${randomId()}.${extension}`;

  const { data, error } = await supabaseBreaker.execute(() =>
    supabase.storage.from(bucket).createSignedUploadUrl(objectPath)
  );
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Failed to create signed upload URL');
  }

  const uploadUrl = toAbsoluteUrl(data.signedUrl);
  const { data: publicData } = supabase.storage.from(bucket).getPublicUrl(objectPath);

  return {
    bucket,
    isPublicBucket: rule.publicRead,
    objectPath,
    publicUrl: rule.publicRead ? publicData.publicUrl : null,
    signedUploadUrl: uploadUrl,
    token: data.token,
  };
};

export const createSignedReadUrl = async ({
  bucket,
  expiresInSeconds,
  objectPath,
}: CreateReadInput) => {
  const safePath = normalizePath(objectPath);
  const rule = getBucketRule(bucket);

  if (!isFolderAllowed(safePath, rule.folderPrefixes)) {
    throw new Error('Object path is not allowed for the selected bucket');
  }

  const { data, error } = await supabaseBreaker.execute(() =>
    supabase.storage.from(bucket).createSignedUrl(safePath, expiresInSeconds)
  );
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Failed to create signed read URL');
  }

  return {
    bucket,
    objectPath: safePath,
    signedUrl: toAbsoluteUrl(data.signedUrl),
    expiresInSeconds,
  };
};

export const uploadObjectToBucket = async ({
  bucket,
  contentType,
  data,
  objectPath,
}: {
  bucket: AllowedBucket;
  objectPath: string;
  data: Buffer;
  contentType: string;
}) => {
  const safePath = normalizePath(objectPath);
  const rule = getBucketRule(bucket);
  if (!isFolderAllowed(safePath, rule.folderPrefixes)) {
    throw new Error('Object path is not allowed for the selected bucket');
  }

  const { error } = await supabaseBreaker.execute(() =>
    supabase.storage.from(bucket).upload(safePath, data, {
      contentType,
      upsert: true,
    })
  );
  if (error) {
    throw new Error(error.message || 'Failed to upload object');
  }
  return { bucket, objectPath: safePath };
};

export const deleteObjectFromBucket = async ({
  bucket,
  objectPath,
}: {
  bucket: AllowedBucket;
  objectPath: string;
}) => {
  const safePath = normalizePath(objectPath);
  const rule = getBucketRule(bucket);
  if (!isFolderAllowed(safePath, rule.folderPrefixes)) {
    throw new Error('Object path is not allowed for the selected bucket');
  }
  const { error } = await supabaseBreaker.execute(() =>
    supabase.storage.from(bucket).remove([safePath])
  );
  if (error) {
    throw new Error(error.message || 'Failed to delete object');
  }
  return { bucket, objectPath: safePath };
};

export const normalizeMediaReferenceForStorage = (
  value: string | null | undefined,
  bucket: AllowedBucket
) => {
  if (!value || !value.trim()) {
    return value ?? undefined;
  }

  const normalizedPath = toAllowedObjectPath(value, bucket);
  if (!normalizedPath) {
    return value;
  }

  return normalizedPath;
};

export const normalizeMediaReferenceArrayForStorage = (
  values: string[] | null | undefined,
  bucket: AllowedBucket
) =>
  (values || [])
    .map((value) => normalizeMediaReferenceForStorage(value, bucket))
    .filter(Boolean) as string[];

export const resolveMediaReference = async (
  value: string | null | undefined,
  bucket: AllowedBucket,
  expiresInSeconds = 300
) => {
  if (!value || !value.trim()) {
    return null;
  }

  const rule = getBucketRule(bucket);
  const normalizedPath = toAllowedObjectPath(value, bucket);
  if (!normalizedPath) {
    return value;
  }

  if (rule.publicRead) {
    const { data } = supabase.storage.from(bucket).getPublicUrl(normalizedPath);
    return data.publicUrl;
  }

  const signed = await createSignedReadUrl({
    bucket,
    expiresInSeconds,
    objectPath: normalizedPath,
  });
  return signed.signedUrl;
};

export const resolveMediaReferenceArray = async (
  values: string[] | null | undefined,
  bucket: AllowedBucket,
  expiresInSeconds = 300
) => {
  const resolved = await Promise.all(
    (values || []).map((value) => resolveMediaReference(value, bucket, expiresInSeconds))
  );
  return resolved.filter(Boolean) as string[];
};

export const mediaBucketNames = Object.keys(MEDIA_BUCKET_RULES) as AllowedBucket[];
