import type { Request, Response } from 'express';

import { createSignedReadUrl, createSignedUploadUrl } from '../services/supabaseMediaService';
import { badRequestResponse, errorResponse, successResponse } from '../utils/apiResponse';

export const getSignedUploadUrl = async (req: Request, res: Response): Promise<void> => {
  try {
    const { bucket, fileExtension, fileNamePrefix, folder } = req.body;

    const uploadData = await createSignedUploadUrl({
      bucket,
      fileExtension,
      fileNamePrefix,
      folder,
    });

    successResponse(res, uploadData, 'Signed upload URL generated');
    return;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create signed upload URL';
    if (message.toLowerCase().includes('not allowed')) {
      badRequestResponse(res, message);
      return;
    }
    errorResponse(res, message, 500, 'SIGNED_UPLOAD_URL_FAILED');
  }
};

export const getSignedReadUrl = async (req: Request, res: Response): Promise<void> => {
  try {
    const { bucket, expiresInSeconds, objectPath } = req.body;

    const readData = await createSignedReadUrl({
      bucket,
      expiresInSeconds,
      objectPath,
    });

    successResponse(res, readData, 'Signed read URL generated');
    return;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create signed read URL';
    if (message.toLowerCase().includes('not allowed')) {
      badRequestResponse(res, message);
      return;
    }
    errorResponse(res, message, 500, 'SIGNED_READ_URL_FAILED');
  }
};
