import { ExportFormat, ExportJobStatus } from '@prisma/client';
import type { Request, Response } from 'express';

import {
  createExportJob,
  getExportJobByIdForUser,
  listExportJobs,
  resolveSignedDownloadForJob,
} from '../services/exportJobService';
import { badRequestResponse, errorResponse, successResponse } from '../utils/apiResponse';

const parseExportFormat = (value: unknown): ExportFormat | null => {
  if (value === 'csv' || value === 'CSV') return ExportFormat.CSV;
  if (value === 'xlsx' || value === 'XLSX') return ExportFormat.XLSX;
  if (value === 'json' || value === 'JSON') return ExportFormat.JSON;
  return null;
};

const parseStatus = (value: unknown): ExportJobStatus | null => {
  if (!value) return null;
  const normalized = String(value).toUpperCase();
  if (normalized === 'QUEUED') return ExportJobStatus.QUEUED;
  if (normalized === 'PROCESSING') return ExportJobStatus.PROCESSING;
  if (normalized === 'COMPLETED') return ExportJobStatus.COMPLETED;
  if (normalized === 'FAILED') return ExportJobStatus.FAILED;
  return null;
};

export const createExportJobHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      badRequestResponse(res, 'Unauthorized');
      return;
    }

    const format = parseExportFormat(req.body?.format);
    const type = String(req.body?.exportType || req.body?.type || '').trim();
    const filters = (req.body?.filters as Record<string, unknown> | undefined) || {};

    if (!type) {
      badRequestResponse(res, 'exportType is required');
      return;
    }
    if (!format) {
      badRequestResponse(res, 'format must be one of csv/xlsx/json');
      return;
    }

    const job = await createExportJob({
      userId,
      type,
      format,
      filtersJson: filters,
    });

    successResponse(
      res,
      {
        jobId: job.id,
        status: job.status,
      },
      'Export job queued',
      201,
    );
  } catch (error) {
    errorResponse(res, 'Failed to create export job', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const listExportJobsHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      badRequestResponse(res, 'Unauthorized');
      return;
    }
    const status = parseStatus(req.query.status);
    const jobs = await listExportJobs(userId, status || undefined);
    successResponse(res, jobs, 'Export jobs retrieved successfully');
  } catch (error) {
    errorResponse(res, 'Failed to fetch export jobs', 500, 'INTERNAL_ERROR', error as Error);
  }
};

export const getExportJobByIdHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const jobId = Number(req.params.jobId);
    if (!userId || Number.isNaN(jobId) || jobId < 1) {
      badRequestResponse(res, 'Invalid request');
      return;
    }

    const job = await getExportJobByIdForUser(jobId, userId);
    if (!job) {
      res.status(404).json({ success: false, message: 'Export job not found' });
      return;
    }

    const signedFile = await resolveSignedDownloadForJob(job);
    successResponse(res, {
      error: job.error,
      file: signedFile
        ? {
            ...signedFile,
            fileName: job.fileName,
            mimeType: job.mimeType,
            totalRows: job.totalRows,
          }
        : null,
      jobId: job.id,
      progress: job.progress,
      status: job.status,
      type: job.type,
      updatedAt: job.updatedAt,
    });
  } catch (error) {
    errorResponse(res, 'Failed to fetch export job', 500, 'INTERNAL_ERROR', error as Error);
  }
};

