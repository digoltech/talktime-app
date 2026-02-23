import axios from 'axios';
import type { AxiosResponse } from 'axios';

import api from '@/api/api';
import { mapApiError } from '@/lib/errors/mapApiError';

import type { RequestConfig, RequestOptions } from './types';

const withAuthHeader = <TData>(config: RequestConfig<TData>, accessToken?: string | null): RequestConfig<TData> => {
  if (!accessToken) return config;
  return {
    ...config,
    headers: {
      ...(config.headers || {}),
      Authorization: `Bearer ${accessToken}`,
    },
  };
};

export const request = async <TResponse = any, TData = any>(
  config: RequestConfig<TData>,
  options: RequestOptions = {},
): Promise<AxiosResponse<TResponse>> => {
  try {
    const finalConfig = withAuthHeader(config, options.accessToken);
    const response = await api.request<TResponse, AxiosResponse<TResponse>, TData>(finalConfig);
    return response;
  } catch (error) {
    const mapped = mapApiError(error, {
      action: options.context?.action,
      endpoint: options.context?.endpoint ?? config.url,
    });
    if (error && typeof error === 'object') {
      throw Object.assign(error as Record<string, unknown>, { appError: mapped });
    }
    throw mapped;
  }
};

export const createCrudService = (baseContextAction: string) => {
  const get = <TResponse = any, TData = any>(url: string, config?: RequestConfig<TData>, options?: RequestOptions) =>
    request<TResponse, TData>(
      {
        ...(config || {}),
        method: 'get',
        url,
      },
      {
        ...(options || {}),
        context: { action: options?.context?.action || baseContextAction, endpoint: url },
      },
    );

  const post = <TResponse = any, TData = any>(
    url: string,
    data?: TData,
    config?: RequestConfig<TData>,
    options?: RequestOptions,
  ) =>
    request<TResponse, TData>(
      {
        ...(config || {}),
        data: data as TData,
        method: 'post',
        url,
      },
      {
        ...(options || {}),
        context: { action: options?.context?.action || baseContextAction, endpoint: url },
      },
    );

  const put = <TResponse = any, TData = any>(
    url: string,
    data?: TData,
    config?: RequestConfig<TData>,
    options?: RequestOptions,
  ) =>
    request<TResponse, TData>(
      {
        ...(config || {}),
        data: data as TData,
        method: 'put',
        url,
      },
      {
        ...(options || {}),
        context: { action: options?.context?.action || baseContextAction, endpoint: url },
      },
    );

  const patch = <TResponse = any, TData = any>(
    url: string,
    data?: TData,
    config?: RequestConfig<TData>,
    options?: RequestOptions,
  ) =>
    request<TResponse, TData>(
      {
        ...(config || {}),
        data: data as TData,
        method: 'patch',
        url,
      },
      {
        ...(options || {}),
        context: { action: options?.context?.action || baseContextAction, endpoint: url },
      },
    );

  const del = <TResponse = any, TData = any>(
    url: string,
    config?: RequestConfig<TData>,
    options?: RequestOptions,
  ) =>
    request<TResponse, TData>(
      {
        ...(config || {}),
        method: 'delete',
        url,
      },
      {
        ...(options || {}),
        context: { action: options?.context?.action || baseContextAction, endpoint: url },
      },
    );

  return { delete: del, get, patch, post, put };
};

export const isMappedAppError = (error: unknown) =>
  Boolean(error && typeof error === 'object' && 'code' in (error as Record<string, unknown>));

export const isAxiosNetworkError = (error: unknown) => axios.isAxiosError(error) && !error.response;
