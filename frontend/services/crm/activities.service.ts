import type { RequestOptions } from '@/services/core/types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('CRM activity request failed');

const activitiesService = {
  ...crud,
  byCustomer: <TResponse = any>(
    customerId: number | string,
    params?: Record<string, unknown>,
    options?: RequestOptions,
  ) =>
    crud.get<TResponse>(
      `/activities/customer/${customerId}`,
      { params },
      {
        ...(options || {}),
        context: { action: 'Load customer activities failed', endpoint: `/activities/customer/${customerId}` },
      },
    ),
  recent: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(
      '/activities/recent',
      { params },
      {
        ...(options || {}),
        context: { action: 'Load activities failed', endpoint: '/activities/recent' },
      },
    ),
  types: <TResponse = any>(options?: RequestOptions) =>
    crud.get<TResponse>('/activities/types', undefined, {
      ...(options || {}),
      context: { action: 'Load activity types failed', endpoint: '/activities/types' },
    }),
};

export default activitiesService;
