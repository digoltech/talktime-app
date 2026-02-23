import { createCrudService } from '@/services/core/request';
import type { RequestConfig, RequestOptions } from '@/services/core/types';

import type { NewPhoneFormData } from '@/types/newPhone.types';

const crud = createCrudService('New phone request failed');

const newPhoneService = {
  ...crud,
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/newPhones', { params }, {
      ...(options || {}),
      context: { action: 'Load phones failed', endpoint: '/newPhones' },
    }),
  add: <TResponse = any>(payload: Partial<NewPhoneFormData>, config?: RequestConfig, options?: RequestOptions) =>
    crud.post<TResponse>('/newPhones/add', payload, config, {
      ...(options || {}),
      context: { action: 'Create phone failed', endpoint: '/newPhones/add' },
    }),
  getById: <TResponse = any>(id: string | number, options?: RequestOptions) =>
    crud.get<TResponse>(`/newPhones/${id}`, undefined, {
      ...(options || {}),
      context: { action: 'Load phone failed', endpoint: `/newPhones/${id}` },
    }),
  updateById: <TResponse = any>(id: string | number, payload: unknown, config?: RequestConfig, options?: RequestOptions) =>
    crud.patch<TResponse>(`/newPhones/${id}`, payload, config, {
      ...(options || {}),
      context: { action: 'Update phone failed', endpoint: `/newPhones/${id}` },
    }),
};

export default newPhoneService;
