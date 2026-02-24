import type { RequestOptions } from '@/services/core/types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('CRM customers request failed');

const customersService = {
  ...crud,
  getById: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.get<TResponse>(`/customers/${id}`, undefined, {
      ...(options || {}),
      context: { action: 'Load customer failed', endpoint: `/customers/${id}` },
    }),
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(
      '/customers',
      { params },
      {
        ...(options || {}),
        context: { action: 'Load customers failed', endpoint: '/customers' },
      },
    ),
};

export default customersService;
