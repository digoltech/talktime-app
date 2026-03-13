import type { RequestOptions } from '@/services/core/types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('Customer journey request failed');

const customerJourneysService = {
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/customer-journeys', { params }, {
      ...(options || {}),
      context: { action: 'Load customer journeys failed', endpoint: '/customer-journeys' },
    }),
  complete: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.patch<TResponse>(`/customer-journeys/${id}/complete`, {}, undefined, {
      ...(options || {}),
      context: { action: 'Complete customer journey failed', endpoint: `/customer-journeys/${id}/complete` },
    }),
};

export default customerJourneysService;
