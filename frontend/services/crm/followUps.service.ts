import type { RequestOptions } from '@/services/core/types';
import type { CreateFollowUpInput } from '@/types/crm/followup.types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('CRM follow-up request failed');

const followUpsService = {
  ...crud,
  create: <TResponse = any>(payload: CreateFollowUpInput, options?: RequestOptions) =>
    crud.post<TResponse>('/followUps', payload, undefined, {
      ...(options || {}),
      context: { action: 'Create follow-up failed', endpoint: '/followUps' },
    }),
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(
      '/followUps',
      { params },
      {
        ...(options || {}),
        context: { action: 'Load follow-ups failed', endpoint: '/followUps' },
      },
    ),
  markDone: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.patch<TResponse>(`/followUps/${id}/done`, {}, undefined, {
      ...(options || {}),
      context: { action: 'Mark follow-up done failed', endpoint: `/followUps/${id}/done` },
    }),
  missed: <TResponse = any>(options?: RequestOptions) =>
    crud.get<TResponse>('/followUps/missed', undefined, {
      ...(options || {}),
      context: { action: 'Load missed follow-ups failed', endpoint: '/followUps/missed' },
    }),
  overdue: <TResponse = any>(options?: RequestOptions) =>
    crud.get<TResponse>('/followUps/overdue', undefined, {
      ...(options || {}),
      context: { action: 'Load overdue follow-ups failed', endpoint: '/followUps/overdue' },
    }),
  reschedule: <TResponse = any>(
    id: number | string,
    payload: { followUpDate: string; note?: string },
    options?: RequestOptions,
  ) =>
    crud.patch<TResponse>(`/followUps/${id}/reschedule`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Reschedule follow-up failed', endpoint: `/followUps/${id}/reschedule` },
    }),
  summary: <TResponse = any>(options?: RequestOptions) =>
    crud.get<TResponse>('/followUps/summary', undefined, {
      ...(options || {}),
      context: { action: 'Load follow-up summary failed', endpoint: '/followUps/summary' },
    }),
  today: <TResponse = any>(options?: RequestOptions) =>
    crud.get<TResponse>('/followUps/today', undefined, {
      ...(options || {}),
      context: { action: 'Load today follow-ups failed', endpoint: '/followUps/today' },
    }),
};

export default followUpsService;
