import { ExportFormat, ExportJobStatus, Prisma } from '@prisma/client';

import { prisma } from '../configs/database';
import { NotificationType } from '../utils/constants';
import { buildExportBinary } from '../utils/exportFile';

import { createNotification } from './crm/notificationService';
import {
  createSignedReadUrl,
  deleteObjectFromBucket,
  uploadObjectToBucket,
} from './supabaseMediaService';

const EXPORT_BUCKET = 'exports-files';
const SIGNED_URL_TTL_SECONDS = 15 * 60;

interface CreateExportJobInput {
  userId: number;
  type: string;
  format: ExportFormat;
  filtersJson?: Record<string, unknown> | null;
}

const toLowerExportFormat = (format: ExportFormat): 'csv' | 'xlsx' | 'json' => {
  if (format === ExportFormat.CSV) return 'csv';
  if (format === ExportFormat.XLSX) return 'xlsx';
  return 'json';
};

export const createExportJob = async (input: CreateExportJobInput) =>
  prisma.exportJob.create({
    data: {
      userId: input.userId,
      type: input.type,
      format: input.format,
      filtersJson: (input.filtersJson ?? null) as Prisma.InputJsonValue,
      status: ExportJobStatus.QUEUED,
      progress: 0,
    },
  });

export const listExportJobs = async (userId: number, status?: ExportJobStatus) =>
  prisma.exportJob.findMany({
    select: {
      id: true,
      type: true,
      format: true,
      status: true,
      progress: true,
      fileName: true,
      mimeType: true,
      totalRows: true,
      error: true,
      startedAt: true,
      finishedAt: true,
      createdAt: true,
      updatedAt: true,
    },
    where: {
      userId,
      ...(status ? { status } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

export const getExportJobByIdForUser = async (jobId: number, userId: number) =>
  prisma.exportJob.findFirst({
    where: { id: jobId, userId },
  });

export const retryExportJobForUser = async (jobId: number, userId: number) => {
  const sourceJob = await prisma.exportJob.findFirst({
    where: { id: jobId, userId },
  });
  if (!sourceJob) return null;
  if (sourceJob.status !== ExportJobStatus.FAILED) {
    throw new Error('Only failed export jobs can be retried');
  }
  const sourceFilters = (sourceJob.filtersJson as Record<string, unknown> | null) || null;
  if (!hasAsyncRowsPayload(sourceFilters)) {
    throw new Error('This export cannot be retried asynchronously because rows[] is missing');
  }

  return prisma.exportJob.create({
    data: {
      userId,
      type: sourceJob.type,
      format: sourceJob.format,
      filtersJson: (sourceFilters ?? null) as Prisma.InputJsonValue,
      status: ExportJobStatus.QUEUED,
      progress: 0,
    },
  });
};

export const deleteExportJobForUser = async (jobId: number, userId: number) => {
  const job = await prisma.exportJob.findFirst({
    where: { id: jobId, userId },
  });
  if (!job) return null;

  if (job.objectPath) {
    try {
      await deleteObjectFromBucket({
        bucket: EXPORT_BUCKET,
        objectPath: job.objectPath,
      });
    } catch (error) {
      console.error('[export-job.delete-file-failed]', {
        error: (error as Error).message,
        jobId: job.id,
        objectPath: job.objectPath,
        userId,
      });
    }
  }

  await prisma.exportJob.delete({
    where: { id: job.id },
  });

  return { deleted: true };
};

const notifyExportJobStatus = async (
  userId: number,
  jobId: number,
  status: 'COMPLETED' | 'FAILED',
  fileName?: string | null,
  failureReason?: string | null
) => {
  const isCompleted = status === ExportJobStatus.COMPLETED;
  try {
    await createNotification({
      userId,
      title: isCompleted ? 'Export completed' : 'Export failed',
      message: isCompleted
        ? `Your export${fileName ? ` (${fileName})` : ''} is ready to download.`
        : `Export job #${jobId} failed${failureReason ? `: ${failureReason}` : '.'}`,
      type: isCompleted
        ? NotificationType.EXPORT_JOB_COMPLETED
        : NotificationType.EXPORT_JOB_FAILED,
      entity: 'export_job',
      entityId: jobId,
    });
  } catch (notificationError) {
    console.error('[export-job.notify-failed]', {
      error: (notificationError as Error).message,
      jobId,
      status,
      userId,
    });
  }
};

const resolveRowsFromFilters = (filters: Record<string, unknown> | null | undefined) => {
  const rows = (filters?.rows as unknown[]) || [];
  if (!Array.isArray(rows)) return [];
  return rows.filter((row) => !!row && typeof row === 'object' && !Array.isArray(row)) as Record<
    string,
    unknown
  >[];
};

const hasAsyncRowsPayload = (filters: Record<string, unknown> | null | undefined) =>
  resolveRowsFromFilters(filters).length > 0;

const resolveFilePrefix = (
  jobType: string,
  filters: Record<string, unknown> | null | undefined
) => {
  const explicit = String(filters?.filePrefix || '').trim();
  if (explicit) return explicit;
  return (
    jobType
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .slice(0, 64) || 'export'
  );
};

export const processExportJobById = async (jobId: number) => {
  const job = await prisma.exportJob.findUnique({ where: { id: jobId } });
  if (!job || job.status !== ExportJobStatus.QUEUED) return;

  await prisma.exportJob.update({
    where: { id: jobId },
    data: {
      status: ExportJobStatus.PROCESSING,
      progress: 10,
      startedAt: new Date(),
      error: null,
    },
  });

  try {
    const filters = (job.filtersJson as Record<string, unknown> | null) || null;
    const rows = resolveRowsFromFilters(filters);
    if (!rows.length) {
      throw new Error('Async export currently requires rows[] in filters payload');
    }

    const format = toLowerExportFormat(job.format);
    const filePrefix = resolveFilePrefix(job.type, filters);
    const binary = buildExportBinary(rows, format, filePrefix);
    const objectPath = `exports/${job.userId}/${job.id}/${binary.fileName}`;

    await prisma.exportJob.update({
      where: { id: job.id },
      data: { progress: 65 },
    });

    await uploadObjectToBucket({
      bucket: EXPORT_BUCKET,
      objectPath,
      contentType: binary.mimeType,
      data: binary.content,
    });

    const completedJob = await prisma.exportJob.update({
      where: { id: job.id },
      data: {
        status: ExportJobStatus.COMPLETED,
        progress: 100,
        objectPath,
        fileName: binary.fileName,
        mimeType: binary.mimeType,
        totalRows: binary.totalRows,
        finishedAt: new Date(),
      },
    });
    await notifyExportJobStatus(
      job.userId,
      job.id,
      ExportJobStatus.COMPLETED,
      completedJob.fileName,
      null
    );
  } catch (error) {
    const message = (error as Error).message;
    await prisma.exportJob.update({
      where: { id: job.id },
      data: {
        status: ExportJobStatus.FAILED,
        progress: 100,
        error: message,
        finishedAt: new Date(),
      },
    });
    await notifyExportJobStatus(job.userId, job.id, ExportJobStatus.FAILED, null, message);
  }
};

export const processQueuedExportJobs = async (batchSize = 10) => {
  const queued = await prisma.exportJob.findMany({
    where: { status: ExportJobStatus.QUEUED },
    orderBy: { createdAt: 'asc' },
    take: batchSize,
    select: { id: true },
  });

  for (const item of queued) {
    await processExportJobById(item.id);
  }
};

export const resolveSignedDownloadForJob = async (job: {
  objectPath: string | null;
  status: ExportJobStatus;
}) => {
  if (job.status !== ExportJobStatus.COMPLETED || !job.objectPath) return null;
  const signed = await createSignedReadUrl({
    bucket: EXPORT_BUCKET,
    objectPath: job.objectPath,
    expiresInSeconds: SIGNED_URL_TTL_SECONDS,
  });
  return {
    expiresInSeconds: SIGNED_URL_TTL_SECONDS,
    url: signed.signedUrl,
  };
};
