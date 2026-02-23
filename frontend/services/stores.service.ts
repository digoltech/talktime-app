import { createCrudService } from '@/services/core/request';
import type { RequestConfig, RequestOptions } from '@/services/core/types';

import type { StoreForm } from '@/types/store.types';

const crud = createCrudService('Store request failed');

const storesService = {
  ...crud,
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/stores', { params }, { ...(options || {}), context: { action: 'Load stores failed', endpoint: '/stores' } }),
  listDeactivated: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/stores/deactivated', { params }, {
      ...(options || {}),
      context: { action: 'Load deactivated stores failed', endpoint: '/stores/deactivated' },
    }),
  add: <TResponse = any>(payload: Partial<StoreForm>, config?: RequestConfig, options?: RequestOptions) =>
    crud.post<TResponse>('/stores/add', payload, config, {
      ...(options || {}),
      context: { action: 'Create store failed', endpoint: '/stores/add' },
    }),
  getById: <TResponse = any>(id: string | number, params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(`/stores/${id}`, { params }, {
      ...(options || {}),
      context: { action: 'Load store failed', endpoint: `/stores/${id}` },
    }),
  updateById: <TResponse = any>(id: string | number, payload: unknown, options?: RequestOptions) =>
    crud.put<TResponse>(`/stores/${id}`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Update store failed', endpoint: `/stores/${id}` },
    }),
};

export default storesService;
