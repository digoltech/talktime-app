import type { RequestOptions } from '@/services/core/types';
import { createCrudService } from '@/services/core/request';

const crud = createCrudService('Export jobs request failed');

export type ExportJobStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export type ExportJob = {
  id: number;
  type: string;
  format: 'CSV' | 'XLSX' | 'JSON';
  status: ExportJobStatus;
  progress: number;
  fileName?: string | null;
  mimeType?: string | null;
  totalRows?: number | null;
  error?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

const exportJobsService = {
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(
      '/exports/jobs',
      { params },
      {
        ...(options || {}),
        context: { action: 'Load export jobs failed', endpoint: '/exports/jobs' },
      },
    ),
  getById: <TResponse = any>(jobId: number | string, options?: RequestOptions) =>
    crud.get<TResponse>(
      `/exports/jobs/${jobId}`,
      undefined,
      {
        ...(options || {}),
        context: { action: 'Load export job failed', endpoint: `/exports/jobs/${jobId}` },
      },
    ),
  retry: <TResponse = any>(jobId: number | string, options?: RequestOptions) =>
    crud.post<TResponse>(
      `/exports/jobs/${jobId}/retry`,
      {},
      undefined,
      {
        ...(options || {}),
        context: { action: 'Retry export job failed', endpoint: `/exports/jobs/${jobId}/retry` },
      },
    ),
  delete: <TResponse = any>(jobId: number | string, options?: RequestOptions) =>
    crud.delete<TResponse>(
      `/exports/jobs/${jobId}`,
      undefined,
      {
        ...(options || {}),
        context: { action: 'Delete export job failed', endpoint: `/exports/jobs/${jobId}` },
      },
    ),
};

export default exportJobsService;
