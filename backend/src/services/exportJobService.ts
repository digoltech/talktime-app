import { ExportFormat, ExportJobStatus, Prisma } from '@prisma/client';

import { prisma } from '../configs/database';
import { createSignedReadUrl, uploadObjectToBucket } from './supabaseMediaService';
import { buildExportBinary } from '../utils/exportFile';

const EXPORT_BUCKET = 'exports-files';
const SIGNED_URL_TTL_SECONDS = 15 * 60;

type CreateExportJobInput = {
  userId: number;
  type: string;
  format: ExportFormat;
  filtersJson?: Record<string, unknown> | null;
};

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

const resolveRowsFromFilters = (filters: Record<string, unknown> | null | undefined) => {
  const rows = (filters?.rows as unknown[]) || [];
  if (!Array.isArray(rows)) return [];
  return rows.filter(row => !!row && typeof row === 'object' && !Array.isArray(row)) as Record<string, unknown>[];
};

const resolveFilePrefix = (jobType: string, filters: Record<string, unknown> | null | undefined) => {
  const explicit = String(filters?.filePrefix || '').trim();
  if (explicit) return explicit;
  return jobType.toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 64) || 'export';
};

const processJob = async (jobId: number) => {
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

    await prisma.exportJob.update({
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
  } catch (error) {
    await prisma.exportJob.update({
      where: { id: job.id },
      data: {
        status: ExportJobStatus.FAILED,
        progress: 100,
        error: (error as Error).message,
        finishedAt: new Date(),
      },
    });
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
    await processJob(item.id);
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
