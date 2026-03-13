import type { RequestOptions } from '@/services/core/types';
import type { CreateLeadInput, LeadExportFilters, LeadExportFormat, UpdateLeadInput } from '@/types/crm/lead.types';
import type { LeadImportProvider } from '@/constants/crm/leadSources';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('CRM leads request failed');

const leadsService = {
  ...crud,
  add: <TResponse = any>(payload: CreateLeadInput, options?: RequestOptions) =>
    crud.post<TResponse>('/leads/add', payload, undefined, {
      ...(options || {}),
      context: { action: 'Create lead failed', endpoint: '/leads/add' },
    }),
  addNote: <TResponse = any>(
    id: number | string,
    payload: { note: string },
    options?: RequestOptions,
  ) =>
    crud.post<TResponse>(`/leads/${id}/notes`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Add lead note failed', endpoint: `/leads/${id}/notes` },
    }),
  exportBulk: <TResponse = any>(payload: { format: LeadExportFormat } & LeadExportFilters, options?: RequestOptions) =>
    crud.post<TResponse>('/leads/export', payload, undefined, {
      ...(options || {}),
      context: { action: 'Export leads failed', endpoint: '/leads/export' },
    }),
  getById: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.get<TResponse>(`/leads/${id}`, undefined, {
      ...(options || {}),
      context: { action: 'Load lead failed', endpoint: `/leads/${id}` },
    }),
  getIntelligence: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.get<TResponse>(`/leads/${id}/intelligence`, undefined, {
      ...(options || {}),
      context: { action: 'Load lead intelligence failed', endpoint: `/leads/${id}/intelligence` },
    }),
  importBulk: <TResponse = any>(
    payload: { fileName: string; contentBase64: string; importProvider: LeadImportProvider },
    options?: RequestOptions,
  ) =>
    crud.post<TResponse>('/leads/import', payload, undefined, {
      ...(options || {}),
      context: { action: 'Import leads failed', endpoint: '/leads/import' },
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
  recomputeScore: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.post<TResponse>(`/leads/${id}/recompute-score`, {}, undefined, {
      ...(options || {}),
      context: { action: 'Recompute lead score failed', endpoint: `/leads/${id}/recompute-score` },
    }),
  recomputeScoresBatch: <TResponse = any>(
    payload: { storeId?: number; status?: string; dateFrom?: string; dateTo?: string; limit?: number },
    options?: RequestOptions,
  ) =>
    crud.post<TResponse>('/leads/recompute-scores', payload, undefined, {
      ...(options || {}),
      context: { action: 'Batch lead score recompute failed', endpoint: '/leads/recompute-scores' },
    }),
  recommendationAct: <TResponse = any>(
    leadId: number | string,
    recommendationId: number | string,
    payload: {
      action: 'CREATE_TASK' | 'DISMISS';
      assigneeId?: number;
      dueDate?: string;
      note?: string;
      storeId?: number;
    },
    options?: RequestOptions,
  ) =>
    crud.post<TResponse>(`/leads/${leadId}/recommendations/${recommendationId}/act`, payload, undefined, {
      ...(options || {}),
      context: {
        action: 'Recommendation action failed',
        endpoint: `/leads/${leadId}/recommendations/${recommendationId}/act`,
      },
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
  update: <TResponse = any>(id: number | string, payload: UpdateLeadInput, options?: RequestOptions) =>
    crud.patch<TResponse>(`/leads/${id}`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Update lead failed', endpoint: `/leads/${id}` },
    }),
  updateStatus: <TResponse = any>(
    id: number | string,
    payload: { status: string; winReason?: string; lossReason?: string },
    options?: RequestOptions,
  ) =>
    crud.patch<TResponse>(`/leads/${id}/status`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Update lead status failed', endpoint: `/leads/${id}/status` },
    }),
};

export default leadsService;
