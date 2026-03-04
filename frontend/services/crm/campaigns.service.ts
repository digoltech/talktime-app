import type { RequestOptions } from '@/services/core/types';
import type { CampaignFilter, CreateCampaignInput } from '@/types/crm/campaign.types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('CRM campaign request failed');

const campaignsService = {
  ...crud,
  addFilteredRecipients: <TResponse = any>(
    id: number | string,
    payload: { filter: CampaignFilter; storeId?: number },
    options?: RequestOptions,
  ) =>
    crud.post<TResponse>(`/campaigns/${id}/filter-recipients`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Add filtered recipients failed', endpoint: `/campaigns/${id}/filter-recipients` },
    }),
  addRecipients: <TResponse = any>(id: number | string, customerIds: number[], options?: RequestOptions) =>
    crud.post<TResponse>(`/campaigns/${id}/recipients`, { customerIds }, undefined, {
      ...(options || {}),
      context: { action: 'Add recipients failed', endpoint: `/campaigns/${id}/recipients` },
    }),
  create: <TResponse = any>(payload: CreateCampaignInput, options?: RequestOptions) =>
    crud.post<TResponse>('/campaigns', payload, undefined, {
      ...(options || {}),
      context: { action: 'Create campaign failed', endpoint: '/campaigns' },
    }),
  getById: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.get<TResponse>(`/campaigns/${id}`, undefined, {
      ...(options || {}),
      context: { action: 'Load campaign failed', endpoint: `/campaigns/${id}` },
    }),
  getFilterOptions: <TResponse = any>(options?: RequestOptions) =>
    crud.get<TResponse>('/campaigns/filter-options', undefined, {
      ...(options || {}),
      context: { action: 'Load filter options failed', endpoint: '/campaigns/filter-options' },
    }),
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(
      '/campaigns',
      { params },
      {
        ...(options || {}),
        context: { action: 'Load campaigns failed', endpoint: '/campaigns' },
      },
    ),
  previewFilter: <TResponse = any>(filter: CampaignFilter, page = 1, limit = 20, options?: RequestOptions) =>
    crud.post<TResponse>(`/campaigns/preview-filter?page=${page}&limit=${limit}`, filter, undefined, {
      ...(options || {}),
      context: { action: 'Preview campaign filter failed', endpoint: '/campaigns/preview-filter' },
    }),
  remove: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.delete<TResponse>(`/campaigns/${id}`, undefined, {
      ...(options || {}),
      context: { action: 'Delete campaign failed', endpoint: `/campaigns/${id}` },
    }),
  send: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.post<TResponse>(`/campaigns/${id}/send`, {}, undefined, {
      ...(options || {}),
      context: { action: 'Send campaign failed', endpoint: `/campaigns/${id}/send` },
    }),
  sendWhatsApp: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.post<TResponse>(`/campaigns/${id}/send-whatsapp`, {}, undefined, {
      ...(options || {}),
      context: { action: 'Queue WhatsApp campaign failed', endpoint: `/campaigns/${id}/send-whatsapp` },
    }),
  update: <TResponse = any>(
    id: number | string,
    payload: {
      message?: string;
      title?: string;
      offerLink?: string | null;
      mediaUrl?: string | null;
      mediaType?: 'IMAGE' | 'VIDEO' | 'AUDIO' | null;
    },
    options?: RequestOptions,
  ) =>
    crud.patch<TResponse>(`/campaigns/${id}`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Update campaign failed', endpoint: `/campaigns/${id}` },
    }),
};

export default campaignsService;
