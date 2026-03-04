import type { RequestOptions } from '@/services/core/types';
import type { CreateTemplateInput } from '@/types/crm/template.types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('CRM template request failed');

const templatesService = {
  ...crud,
  approved: <TResponse = any>(options?: RequestOptions) =>
    crud.get<TResponse>('/templates/approved', undefined, {
      ...(options || {}),
      context: { action: 'Load approved templates failed', endpoint: '/templates/approved' },
    }),
  create: <TResponse = any>(payload: CreateTemplateInput, options?: RequestOptions) =>
    crud.post<TResponse>('/templates', payload, undefined, {
      ...(options || {}),
      context: { action: 'Create template failed', endpoint: '/templates' },
    }),
  duplicate: <TResponse = any>(id: number | string, name: string, displayName: string, options?: RequestOptions) =>
    crud.post<TResponse>(`/templates/${id}/duplicate`, { displayName, name }, undefined, {
      ...(options || {}),
      context: { action: 'Duplicate template failed', endpoint: `/templates/${id}/duplicate` },
    }),
  getById: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.get<TResponse>(`/templates/${id}`, undefined, {
      ...(options || {}),
      context: { action: 'Load template failed', endpoint: `/templates/${id}` },
    }),
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(
      '/templates',
      { params },
      {
        ...(options || {}),
        context: { action: 'Load templates failed', endpoint: '/templates' },
      },
    ),
  preview: <TResponse = any>(id: number | string, variables?: Record<string, string>, options?: RequestOptions) =>
    crud.post<TResponse>(`/templates/${id}/preview`, { variables }, undefined, {
      ...(options || {}),
      context: { action: 'Preview template failed', endpoint: `/templates/${id}/preview` },
    }),
  remove: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.delete<TResponse>(`/templates/${id}`, undefined, {
      ...(options || {}),
      context: { action: 'Delete template failed', endpoint: `/templates/${id}` },
    }),
  submitForApproval: <TResponse = any>(id: number | string, whatsappTemplateName: string, options?: RequestOptions) =>
    crud.post<TResponse>(`/templates/${id}/submit-for-approval`, { whatsappTemplateName }, undefined, {
      ...(options || {}),
      context: { action: 'Submit template failed', endpoint: `/templates/${id}/submit-for-approval` },
    }),
  update: <TResponse = any>(
    id: number | string,
    payload: {
      bodyContent?: string;
      displayName?: string;
      headerType?: 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT' | null;
      mediaUrl?: string | null;
      mediaType?: 'image' | 'video' | 'document' | null;
    },
    options?: RequestOptions,
  ) =>
    crud.patch<TResponse>(`/templates/${id}`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Update template failed', endpoint: `/templates/${id}` },
    }),
};

export default templatesService;
