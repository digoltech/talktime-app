import { createCrudService } from '@/services/core/request';
import type { RequestConfig, RequestOptions } from '@/services/core/types';

import type { DiscountRequestFormData } from '@/types/discountRequest.types';

const crud = createCrudService('Discount request failed');

const discountRequestService = {
  ...crud,
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/discountRequests', { params }, {
      ...(options || {}),
      context: { action: 'Load discount requests failed', endpoint: '/discountRequests' },
    }),
  add: <TResponse = any>(payload: Partial<DiscountRequestFormData>, config?: RequestConfig, options?: RequestOptions) =>
    crud.post<TResponse>('/discountRequests/add', payload, config, {
      ...(options || {}),
      context: { action: 'Create discount request failed', endpoint: '/discountRequests/add' },
    }),
  addLegacy: <TResponse = any>(payload: unknown, config?: RequestConfig, options?: RequestOptions) =>
    crud.post<TResponse>('/discount-requests/add', payload, config, {
      ...(options || {}),
      context: { action: 'Create discount request failed', endpoint: '/discount-requests/add' },
    }),
  getById: <TResponse = any>(id: string | number, params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(`/discountRequests/${id}`, { params }, {
      ...(options || {}),
      context: { action: 'Load discount request failed', endpoint: `/discountRequests/${id}` },
    }),
  review: <TResponse = any>(id: string | number, payload: unknown, options?: RequestOptions) =>
    crud.patch<TResponse>(`/discountRequests/review/${id}`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Review discount request failed', endpoint: `/discountRequests/review/${id}` },
    }),
};

export default discountRequestService;
