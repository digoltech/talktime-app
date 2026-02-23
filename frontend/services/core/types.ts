import type { AxiosRequestConfig } from 'axios';

import type { ErrorContext } from '@/lib/errors/appError';

export type RequestOptions = {
  accessToken?: string | null;
  context?: ErrorContext;
};

export type RequestConfig<TData = unknown> = AxiosRequestConfig<TData>;

export type ApiEnvelope<T> = {
  message?: string;
  data?: T;
} & Record<string, unknown>;

export type PaginatedResponse<T> = {
  data: T[];
  pagination?: {
    page?: number;
    total?: number;
    totalPages?: number;
    limit?: number;
  };
} & Record<string, unknown>;
