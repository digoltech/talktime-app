import type { RequestOptions } from '@/services/core/types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('Quote request failed');

const quotesService = {
  create: <TResponse = any>(payload: Record<string, unknown>, options?: RequestOptions) =>
    crud.post<TResponse>('/quotes', payload, undefined, {
      ...(options || {}),
      context: { action: 'Create quote failed', endpoint: '/quotes' },
    }),
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/quotes', { params }, {
      ...(options || {}),
      context: { action: 'Load quotes failed', endpoint: '/quotes' },
    }),
  updateStatus: <TResponse = any>(id: number | string, payload: Record<string, unknown>, options?: RequestOptions) =>
    crud.patch<TResponse>(`/quotes/${id}/status`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Update quote failed', endpoint: `/quotes/${id}/status` },
    }),
};

export default quotesService;
