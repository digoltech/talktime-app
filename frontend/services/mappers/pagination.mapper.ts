import type { PaginatedResponse } from '@/services/core/types';

export const toPaginatedResponse = <T>(
  raw: Record<string, unknown>,
  dataKey: string,
  paginationKey = 'pagination',
): PaginatedResponse<T> => {
  const rawData = raw[dataKey];
  const list = Array.isArray(rawData) ? (rawData as T[]) : [];
  const rawPagination = raw[paginationKey];
  const pagination =
    rawPagination && typeof rawPagination === 'object'
      ? {
          limit: Number((rawPagination as Record<string, unknown>).limit || 0) || undefined,
          page: Number((rawPagination as Record<string, unknown>).page || 0) || undefined,
          total: Number((rawPagination as Record<string, unknown>).total || 0) || undefined,
          totalPages: Number((rawPagination as Record<string, unknown>).totalPages || 0) || undefined,
        }
      : undefined;

  return {
    ...raw,
    data: list,
    pagination,
  };
};
