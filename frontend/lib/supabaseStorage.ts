import api from '@/api/api';
import { env } from '@/env';
import { get } from '@/lib/storage';

type UploadParams = {
  bucket: string;
  fileNamePrefix?: string;
  folder: string;
  localUri: string;
  mimeType?: string;
};

const inferExtension = (localUri: string, mimeType?: string) => {
  const uriMatch = localUri.match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
  if (uriMatch?.[1]) {
    return uriMatch[1].toLowerCase();
  }

  switch ((mimeType || '').toLowerCase()) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/heic':
      return 'heic';
    default:
      return 'jpg';
  }
};

const ensureConfigured = () => {
  if (!env.supabaseUrl) {
    throw new Error('Supabase Storage is not configured. Set EXPO_PUBLIC_SUPABASE_URL.');
  }
};

const uploadWithBackendSignedUrl = async ({
  bucket,
  fileNamePrefix,
  folder,
  localUri,
  mimeType,
}: Required<UploadParams> & { mimeType: string }) => {
  const extension = inferExtension(localUri, mimeType);
  const accessToken = await get('accessToken');
  if (!accessToken) {
    throw new Error('Missing auth token for signed upload');
  }

  const signedResponse = await api.post(
    '/media/upload/sign',
    {
      bucket,
      fileExtension: extension,
      fileNamePrefix,
      folder,
    },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  const signedData = signedResponse?.data?.data as
    | {
        objectPath: string;
        publicUrl: string | null;
        signedUploadUrl: string;
      }
    | undefined;

  if (!signedData?.signedUploadUrl || !signedData?.objectPath) {
    throw new Error('Invalid signed upload response');
  }

  const fileResponse = await fetch(localUri);
  if (!fileResponse.ok) {
    throw new Error('Failed to read local file before upload.');
  }

  const blob = await fileResponse.blob();
  const uploadResponse = await fetch(signedData.signedUploadUrl, {
    body: blob,
    headers: {
      'Content-Type': mimeType,
    },
    method: 'PUT',
  });

  if (!uploadResponse.ok) {
    const errorText = await uploadResponse.text();
    throw new Error(errorText || 'Supabase signed upload failed.');
  }

  if (signedData.publicUrl) {
    return {
      path: signedData.objectPath,
      publicUrl: signedData.publicUrl,
    };
  }

  const signedReadResponse = await api.post(
    '/media/read/sign',
    {
      bucket,
      expiresInSeconds: 60 * 60 * 24 * 30,
      objectPath: signedData.objectPath,
    },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  const signedReadUrl = signedReadResponse?.data?.data?.signedUrl as string | undefined;
  if (!signedReadUrl) {
    throw new Error('Failed to create signed read URL for private bucket upload');
  }

  return {
    path: signedData.objectPath,
    publicUrl: signedReadUrl,
  };
};

export async function uploadFileToSupabaseStorage({
  bucket,
  fileNamePrefix = 'upload',
  folder,
  localUri,
  mimeType = 'image/jpeg',
}: UploadParams) {
  ensureConfigured();
  return uploadWithBackendSignedUrl({
    bucket,
    fileNamePrefix,
    folder,
    localUri,
    mimeType,
  });
}

export async function uploadFilesToSupabaseStorage(
  files: { localUri: string; mimeType?: string }[],
  params: Omit<UploadParams, 'localUri' | 'mimeType'>,
) {
  const uploads = await Promise.all(
    files.map(file =>
      uploadFileToSupabaseStorage({
        ...params,
        localUri: file.localUri,
        mimeType: file.mimeType,
      }),
    ),
  );

  return uploads.map(upload => upload.publicUrl);
}
