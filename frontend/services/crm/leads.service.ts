import type { RequestOptions } from '@/services/core/types';
import type { CreateLeadInput } from '@/types/crm/lead.types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('CRM leads request failed');

const leadsService = {
  ...crud,
  add: <TResponse = any>(payload: CreateLeadInput, options?: RequestOptions) =>
    crud.post<TResponse>('/leads/add', payload, undefined, {
      ...(options || {}),
      context: { action: 'Create lead failed', endpoint: '/leads/add' },
    }),
  getById: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.get<TResponse>(`/leads/${id}`, undefined, {
      ...(options || {}),
      context: { action: 'Load lead failed', endpoint: `/leads/${id}` },
    }),
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(
      '/leads',
      { params },
      {
        ...(options || {}),
        context: { action: 'Load leads failed', endpoint: '/leads' },
      },
    ),
  remove: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.delete<TResponse>(`/leads/${id}`, undefined, {
      ...(options || {}),
      context: { action: 'Delete lead failed', endpoint: `/leads/${id}` },
    }),
  updateFollowUp: <TResponse = any>(
    id: number | string,
    payload: { followUpDate: string; note?: string },
    options?: RequestOptions,
  ) =>
    crud.patch<TResponse>(`/leads/${id}/followup`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Schedule lead follow-up failed', endpoint: `/leads/${id}/followup` },
    }),
  updateStatus: <TResponse = any>(id: number | string, status: string, options?: RequestOptions) =>
    crud.patch<TResponse>(`/leads/${id}/status`, { status }, undefined, {
      ...(options || {}),
      context: { action: 'Update lead status failed', endpoint: `/leads/${id}/status` },
    }),
};

export default leadsService;
