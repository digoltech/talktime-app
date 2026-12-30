import type { StoreForm } from '@/types/store.types';
import type { RequestConfig, RequestOptions } from '@/services/core/types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('Store request failed');

const storesService = {
  ...crud,
  add: <TResponse = any>(payload: Partial<StoreForm>, config?: RequestConfig, options?: RequestOptions) =>
    crud.post<TResponse>('/stores/add', payload, config, {
      ...(options || {}),
      context: { action: 'Create store failed', endpoint: '/stores/add' },
    }),
  clearWhatsAppConfig: <TResponse = any>(id: string | number, options?: RequestOptions) =>
    crud.delete<TResponse>(`/stores/${id}/whatsapp-config`, undefined, {
      ...(options || {}),
      context: { action: 'Clear WhatsApp config failed', endpoint: `/stores/${id}/whatsapp-config` },
    }),
  getById: <TResponse = any>(id: string | number, params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(
      `/stores/${id}`,
      { params },
      {
        ...(options || {}),
        context: { action: 'Load store failed', endpoint: `/stores/${id}` },
      },
    ),
  getWhatsAppConfig: <TResponse = any>(id: string | number, options?: RequestOptions) =>
    crud.get<TResponse>(`/stores/${id}/whatsapp-config`, undefined, {
      ...(options || {}),
      context: { action: 'Load WhatsApp config failed', endpoint: `/stores/${id}/whatsapp-config` },
    }),
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(
      '/stores',
      { params },
      { ...(options || {}), context: { action: 'Load stores failed', endpoint: '/stores' } },
    ),
  listDeactivated: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(
      '/stores/deactivated',
      { params },
      {
        ...(options || {}),
        context: { action: 'Load deactivated stores failed', endpoint: '/stores/deactivated' },
      },
    ),
  reactivate: <TResponse = any>(id: string | number, options?: RequestOptions) =>
    crud.put<TResponse>(`/stores/reactivate/${id}`, {}, undefined, {
      ...(options || {}),
      context: { action: 'Reactivate store failed', endpoint: `/stores/reactivate/${id}` },
    }),
  remove: <TResponse = any>(id: string | number, options?: RequestOptions) =>
    crud.delete<TResponse>(`/stores/${id}`, undefined, {
      ...(options || {}),
      context: { action: 'Deactivate store failed', endpoint: `/stores/${id}` },
    }),
  testWhatsAppConfig: <TResponse = any>(id: string | number, options?: RequestOptions) =>
    crud.post<TResponse>(`/stores/${id}/whatsapp-config/test`, {}, undefined, {
      ...(options || {}),
      context: { action: 'Test WhatsApp connection failed', endpoint: `/stores/${id}/whatsapp-config/test` },
    }),
  updateById: <TResponse = any>(id: string | number, payload: unknown, options?: RequestOptions) =>
    crud.put<TResponse>(`/stores/${id}`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Update store failed', endpoint: `/stores/${id}` },
    }),
  updateWhatsAppConfig: <TResponse = any>(
    id: string | number,
    payload: { whatsappAccessToken: string; whatsappBusinessAccId: string; whatsappPhoneNumberId: string },
    options?: RequestOptions,
  ) =>
    crud.put<TResponse>(`/stores/${id}/whatsapp-config`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Update WhatsApp config failed', endpoint: `/stores/${id}/whatsapp-config` },
    }),
};

export default storesService;
