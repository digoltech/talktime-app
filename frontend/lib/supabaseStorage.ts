import { Platform } from 'react-native';
import { File, UploadTask, UploadType } from 'expo-file-system';

import { env } from '@/env';
import { get } from '@/lib/storage';
import mediaService, {
  MEDIA_BUCKET_RULES,
  type MediaBucket,
  type MediaBucketRule,
  type SignUploadResponse,
} from '@/services/media.service';

export { MEDIA_BUCKET_RULES, type MediaBucket };

export interface UploadProgressInfo {
  progress: number;
  bytesSent: number;
  totalBytes: number;
}

export interface UploadFileItem {
  localUri: string;
  mimeType?: string;
  fileName?: string | null;
  fileSize?: number | null;
}

export interface UploadParams {
  folder: string;
  localUri: string;
  mimeType?: string;
  bucket: MediaBucket;
  signal?: AbortSignal;
  fileNamePrefix?: string;
  fileName?: string | null;
  fileSize?: number | null;
  accessToken?: string | null;
  onProgress?: (progress: UploadProgressInfo) => void;
}

export interface UploadFileResult {
  path: string;
  publicUrl: string;
  bucket: MediaBucket;
  isPublicBucket: boolean;
  signedReadUrl: string | null;
}

const DEFAULT_SIGNED_READ_TTL_SECONDS = 60 * 60 * 24 * 30;
const MIN_SIGNED_READ_TTL_SECONDS = 60;
const MAX_SIGNED_READ_TTL_SECONDS = 2592000;

const MIME_TO_EXTENSION: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/gif': 'gif',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'text/csv': 'csv',
};

const getBucketRule = (bucket: MediaBucket): MediaBucketRule => {
  const rule = MEDIA_BUCKET_RULES[bucket];
  if (!rule) {
    throw new Error(`Unsupported storage bucket: ${bucket}`);
  }
  return rule;
};

const sanitizePathSegment = (value: string, fallback: string, maxLength: number) => {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/_-]+/g, '-')
    .replace(/\/+/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .replace(/^-+|-+$/g, '');
  return (cleaned || fallback).slice(0, maxLength);
};

const isFolderAllowed = (folder: string, allowedPrefixes: readonly string[]) =>
  allowedPrefixes.some(prefix => folder === prefix || folder.startsWith(`${prefix}/`));

const inferMimeFromDataUri = (uri: string) => {
  const match = uri.match(/^data:([^;]+);/i);
  return match?.[1]?.trim().toLowerCase() || '';
};

const inferExtension = (localUri: string, mimeType?: string, fileName?: string | null) => {
  const mappedMime = mimeType?.split(';')[0].trim().toLowerCase();
  if (mappedMime === 'image/webp') {
    return 'webp';
  }
  const source = fileName || localUri;
  const cleanedSource = source.split('?')[0].split('#')[0];
  if (!cleanedSource.startsWith('data:')) {
    const match = cleanedSource.match(/\.([a-zA-Z0-9]+)$/);
    if (match?.[1]) {
      return match[1].toLowerCase().slice(0, 10);
    }
  }

  const normalizedMime = (mimeType || inferMimeFromDataUri(localUri) || '').split(';')[0].trim().toLowerCase();
  return MIME_TO_EXTENSION[normalizedMime] || 'jpg';
};

const formatFileSize = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(0)} MB`;

const validateFileSize = (bucket: MediaBucket, sizeBytes?: number | null) => {
  if (!sizeBytes || sizeBytes <= 0) return;
  const rule = getBucketRule(bucket);
  if (sizeBytes > rule.maxSizeBytes) {
    throw new Error(`File exceeds the ${formatFileSize(rule.maxSizeBytes)} limit for ${bucket}.`);
  }
};

const buildSignedUploadUrl = (signedData: SignUploadResponse) => {
  const rawUrl = signedData.signedUploadUrl.startsWith('http')
    ? signedData.signedUploadUrl
    : env.supabaseUrl
      ? `${env.supabaseUrl.replace(/\/+$/, '')}${signedData.signedUploadUrl.startsWith('/') ? '' : '/'}${signedData.signedUploadUrl}`
      : '';

  if (!rawUrl) {
    throw new Error('Signed upload URL is missing or EXPO_PUBLIC_SUPABASE_URL is not configured.');
  }

  const parsed = new URL(rawUrl);
  // Supabase signed upload tokens must be present in the `token` query parameter.
  if (signedData.token && !parsed.searchParams.get('token')) {
    parsed.searchParams.set('token', signedData.token);
  }
  return parsed.toString();
};

const parseUploadErrorMessage = (body: string, status: number) => {
  const fallback = `Upload failed with status ${status}.`;
  if (!body) return fallback;
  try {
    const parsed = JSON.parse(body) as { error?: string; message?: string };
    return parsed.message || parsed.error || fallback;
  } catch {
    return body.trim() || fallback;
  }
};

const toProgressInfo = (bytesSent: number, totalBytes: number): UploadProgressInfo => {
  if (totalBytes <= 0) {
    return { bytesSent, progress: 0, totalBytes };
  }
  return {
    bytesSent,
    progress: Math.min(1, Math.max(0, bytesSent / totalBytes)),
    totalBytes,
  };
};

const resolveAccessToken = async (providedToken?: string | null) => {
  const token = providedToken || (await get('accessToken'));
  if (!token) {
    throw new Error('Missing authentication token. Please sign in again.');
  }
  return token;
};

const uploadBinaryOnNative = async ({
  bucket,
  fileSize,
  localUri,
  mimeType,
  onProgress,
  signal,
  uploadUrl,
}: {
  bucket: MediaBucket;
  fileSize?: number | null;
  localUri: string;
  mimeType: string;
  onProgress?: (progress: UploadProgressInfo) => void;
  signal?: AbortSignal;
  uploadUrl: string;
}) => {
  const file = new File(localUri);
  const resolvedSize = fileSize ?? (file.exists ? file.size : null);
  validateFileSize(bucket, resolvedSize);

  const task = new UploadTask(file, uploadUrl, {
    headers: {
      'Content-Type': mimeType,
      'x-upsert': 'false',
    },
    httpMethod: 'PUT',
    mimeType,
    onProgress: data => {
      if (onProgress) {
        onProgress(toProgressInfo(data.bytesSent, data.totalBytes));
      }
    },
    signal,
    uploadType: UploadType.BINARY_CONTENT,
  });

  try {
    const result = await task.uploadAsync();
    if (result.status < 200 || result.status >= 300) {
      throw new Error(parseUploadErrorMessage(result.body, result.status));
    }
  } finally {
    task.release();
  }
};

const MAX_WEB_UPLOAD_DIMENSION = 1600;
const WEBP_QUALITY = 0.82;
const CONVERTIBLE_RASTER_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png']);

/**
 * Converts JPEG/PNG uploads on Web to compressed WebP (<=1600px) using Canvas
 * when smaller than the original blob, reducing storage and mobile transfer size.
 */
const prepareWebUploadBlob = async (
  localUri: string,
  mimeType: string,
): Promise<{ blob: Blob; effectiveMimeType: string }> => {
  const fileResponse = await fetch(localUri);
  if (!fileResponse.ok) {
    throw new Error('Failed to read local file before upload.');
  }

  const originalBlob = await fileResponse.blob();
  const normalizedMime = (originalBlob.type || mimeType || 'image/jpeg').split(';')[0].trim().toLowerCase();

  if (
    typeof document === 'undefined' ||
    typeof createImageBitmap !== 'function' ||
    !CONVERTIBLE_RASTER_MIMES.has(normalizedMime)
  ) {
    return { blob: originalBlob, effectiveMimeType: normalizedMime };
  }

  try {
    const bitmap = await createImageBitmap(originalBlob);
    const maxEdge = Math.max(bitmap.width, bitmap.height);
    const scale = maxEdge > MAX_WEB_UPLOAD_DIMENSION ? MAX_WEB_UPLOAD_DIMENSION / maxEdge : 1;
    const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
    const targetHeight = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return { blob: originalBlob, effectiveMimeType: normalizedMime };
    }
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    bitmap.close();

    const webpBlob = await new Promise<Blob | null>(resolve => {
      canvas.toBlob(result => resolve(result), 'image/webp', WEBP_QUALITY);
    });

    if (webpBlob && webpBlob.type === 'image/webp' && webpBlob.size > 0 && webpBlob.size <= originalBlob.size) {
      return { blob: webpBlob, effectiveMimeType: 'image/webp' };
    }
  } catch {
    // Fall back to the original image blob if browser decoding/encoding fails.
  }

  return { blob: originalBlob, effectiveMimeType: normalizedMime };
};

const uploadBinaryOnWeb = async ({
  bucket,
  fileSize,
  localUri,
  mimeType,
  onProgress,
  preparedBlob,
  signal,
  uploadUrl,
}: {
  bucket: MediaBucket;
  fileSize?: number | null;
  localUri: string;
  mimeType: string;
  onProgress?: (progress: UploadProgressInfo) => void;
  preparedBlob?: Blob;
  signal?: AbortSignal;
  uploadUrl: string;
}) => {
  let blob = preparedBlob;
  if (!blob) {
    const fileResponse = await fetch(localUri);
    if (!fileResponse.ok) {
      throw new Error('Failed to read local file before upload.');
    }
    blob = await fileResponse.blob();
  }

  validateFileSize(bucket, preparedBlob ? blob.size : (fileSize ?? blob.size));
  const contentType = blob.type || mimeType;

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    xhr.timeout = 90000;
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.setRequestHeader('x-upsert', 'false');

    const onAbort = () => {
      xhr.abort();
      const abortError = new Error('Upload cancelled.');
      abortError.name = 'AbortError';
      reject(abortError);
    };

    const cleanup = () => {
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
    };

    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = event => {
        if (event.lengthComputable) {
          onProgress(toProgressInfo(event.loaded, event.total));
        }
      };
    }

    xhr.onload = () => {
      cleanup();
      if (xhr.status >= 200 && xhr.status < 300) {
        if (onProgress) {
          onProgress(toProgressInfo(blob.size, blob.size));
        }
        resolve();
        return;
      }
      reject(new Error(parseUploadErrorMessage(xhr.responseText, xhr.status)));
    };

    xhr.onerror = () => {
      cleanup();
      reject(new Error('Network error while uploading file to Supabase Storage.'));
    };

    xhr.ontimeout = () => {
      cleanup();
      reject(new Error('Upload timed out. Please check your connection and try again.'));
    };

    xhr.onabort = () => {
      cleanup();
      const abortError = new Error('Upload cancelled.');
      abortError.name = 'AbortError';
      reject(abortError);
    };

    xhr.send(blob);
  });
};

export const formatUploadProgress = (progress: number | null | undefined, fallbackLabel = 'Uploading...') => {
  if (typeof progress !== 'number' || !Number.isFinite(progress)) {
    return fallbackLabel;
  }
  const percent = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  return percent > 0 ? `Uploading ${percent}%` : fallbackLabel;
};

export async function getSignedMediaReadUrl({
  accessToken,
  bucket,
  expiresInSeconds = DEFAULT_SIGNED_READ_TTL_SECONDS,
  objectPath,
}: {
  accessToken?: string | null;
  bucket: MediaBucket;
  expiresInSeconds?: number;
  objectPath: string;
}) {
  const token = await resolveAccessToken(accessToken);
  const clampedTtl = Math.min(MAX_SIGNED_READ_TTL_SECONDS, Math.max(MIN_SIGNED_READ_TTL_SECONDS, expiresInSeconds));
  const response = await mediaService.signRead(
    {
      bucket,
      expiresInSeconds: clampedTtl,
      objectPath,
    },
    { accessToken: token },
  );

  const signedUrl = response?.data?.data?.signedUrl;
  if (!signedUrl) {
    throw new Error('Failed to create signed read URL for private bucket.');
  }
  return signedUrl;
}

export async function uploadFileToSupabaseStorage({
  accessToken: providedToken,
  bucket,
  fileName,
  fileNamePrefix = 'upload',
  fileSize,
  folder,
  localUri,
  mimeType = 'image/jpeg',
  onProgress,
  signal,
}: UploadParams): Promise<UploadFileResult> {
  const rule = getBucketRule(bucket);
  const safeFolder = sanitizePathSegment(folder, '', 160);
  if (!safeFolder || !isFolderAllowed(safeFolder, rule.folderPrefixes)) {
    throw new Error(`Folder "${folder}" is not allowed for bucket "${bucket}".`);
  }

  const rawMimeType = (mimeType || inferMimeFromDataUri(localUri) || 'image/jpeg').trim();
  let preparedWebBlob: Blob | undefined;
  let resolvedMimeType = rawMimeType;

  if (Platform.OS === 'web') {
    const prepared = await prepareWebUploadBlob(localUri, rawMimeType);
    preparedWebBlob = prepared.blob;
    resolvedMimeType = prepared.effectiveMimeType;
    validateFileSize(bucket, preparedWebBlob.size);
  } else {
    validateFileSize(bucket, fileSize);
  }

  const safePrefix = sanitizePathSegment(fileNamePrefix, 'upload', 60);
  const extension = inferExtension(localUri, resolvedMimeType, fileName);
  const accessToken = await resolveAccessToken(providedToken);

  const signedResponse = await mediaService.signUpload(
    {
      bucket,
      fileExtension: extension,
      fileNamePrefix: safePrefix,
      folder: safeFolder,
    },
    { accessToken },
  );

  const signedData = signedResponse?.data?.data;
  if (!signedData?.signedUploadUrl || !signedData?.objectPath) {
    throw new Error('Invalid signed upload response from server.');
  }

  const uploadUrl = buildSignedUploadUrl(signedData);

  if (Platform.OS === 'web') {
    await uploadBinaryOnWeb({
      bucket,
      fileSize,
      localUri,
      mimeType: resolvedMimeType,
      onProgress,
      preparedBlob: preparedWebBlob,
      signal,
      uploadUrl,
    });
  } else {
    await uploadBinaryOnNative({
      bucket,
      fileSize,
      localUri,
      mimeType: resolvedMimeType,
      onProgress,
      signal,
      uploadUrl,
    });
  }

  if (signedData.isPublicBucket && signedData.publicUrl) {
    return {
      bucket,
      isPublicBucket: true,
      path: signedData.objectPath,
      publicUrl: signedData.publicUrl,
      signedReadUrl: null,
    };
  }

  const signedReadUrl = await getSignedMediaReadUrl({
    accessToken,
    bucket,
    expiresInSeconds: DEFAULT_SIGNED_READ_TTL_SECONDS,
    objectPath: signedData.objectPath,
  });

  return {
    bucket,
    isPublicBucket: false,
    path: signedData.objectPath,
    publicUrl: signedReadUrl,
    signedReadUrl,
  };
}

export async function uploadFilesToSupabaseStorage(
  files: UploadFileItem[],
  params: Omit<UploadParams, 'fileName' | 'fileSize' | 'localUri' | 'mimeType'>,
) {
  if (!files.length) {
    return [];
  }

  const progressByIndex = files.map(() => 0);
  const emitAggregateProgress = () => {
    if (!params.onProgress) return;
    const totalProgress = progressByIndex.reduce((sum, value) => sum + value, 0) / files.length;
    params.onProgress({
      bytesSent: Math.round(totalProgress * 100),
      progress: totalProgress,
      totalBytes: 100,
    });
  };

  const uploads = await Promise.all(
    files.map((file, index) =>
      uploadFileToSupabaseStorage({
        ...params,
        fileName: file.fileName,
        fileSize: file.fileSize,
        localUri: file.localUri,
        mimeType: file.mimeType,
        onProgress: info => {
          progressByIndex[index] = info.progress;
          emitAggregateProgress();
        },
      }),
    ),
  );

  return uploads.map(upload => upload.publicUrl);
}
