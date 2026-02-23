import { createCrudService } from '@/services/core/request';
import type { RequestConfig, RequestOptions } from '@/services/core/types';

import type { OldPhoneFormData } from '@/types/oldPhone.types';

const crud = createCrudService('Old phone request failed');

const oldPhoneService = {
  ...crud,
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/oldPhones', { params }, {
      ...(options || {}),
      context: { action: 'Load old phones failed', endpoint: '/oldPhones' },
    }),
  add: <TResponse = any>(payload: Partial<OldPhoneFormData>, config?: RequestConfig, options?: RequestOptions) =>
    crud.post<TResponse>('/oldPhones/add', payload, config, {
      ...(options || {}),
      context: { action: 'Create old phone failed', endpoint: '/oldPhones/add' },
    }),
  getById: <TResponse = any>(id: string | number, options?: RequestOptions) =>
    crud.get<TResponse>(`/oldPhones/${id}`, undefined, {
      ...(options || {}),
      context: { action: 'Load old phone failed', endpoint: `/oldPhones/${id}` },
    }),
  updateById: <TResponse = any>(id: string | number, payload: unknown, config?: RequestConfig, options?: RequestOptions) =>
    crud.patch<TResponse>(`/oldPhones/${id}`, payload, config, {
      ...(options || {}),
      context: { action: 'Update old phone failed', endpoint: `/oldPhones/${id}` },
    }),
};

export default oldPhoneService;
