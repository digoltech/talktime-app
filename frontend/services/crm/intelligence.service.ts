import type { RequestOptions } from '@/services/core/types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('CRM intelligence request failed');

const crmIntelligenceService = {
  ...crud,
  getFunnel: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(
      '/crm/analytics/funnel',
      { params },
      {
        ...(options || {}),
        context: { action: 'Load CRM funnel failed', endpoint: '/crm/analytics/funnel' },
      },
    ),
  getOverview: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(
      '/crm/analytics/overview',
      { params },
      {
        ...(options || {}),
        context: { action: 'Load CRM analytics overview failed', endpoint: '/crm/analytics/overview' },
      },
    ),
  getRuleConfig: <TResponse = any>(storeId?: number, options?: RequestOptions) =>
    crud.get<TResponse>(
      '/crm/rules/config',
      { params: storeId ? { storeId } : undefined },
      {
        ...(options || {}),
        context: { action: 'Load CRM rule config failed', endpoint: '/crm/rules/config' },
      },
    ),
  previewCampaignRecommendations: <TResponse = any>(
    payload: { storeId?: number; campaignContext?: Record<string, unknown> },
    options?: RequestOptions,
  ) =>
    crud.post<TResponse>('/campaigns/recommendations/preview', payload, undefined, {
      ...(options || {}),
      context: {
        action: 'Load campaign recommendations failed',
        endpoint: '/campaigns/recommendations/preview',
      },
    }),
  updateRuleConfig: <TResponse = any>(
    payload: {
      scopeType: 'GLOBAL' | 'STORE';
      storeId?: number;
      thresholds: { high: number; medium: number; low: number };
      weights: Record<string, number>;
    },
    options?: RequestOptions,
  ) =>
    crud.put<TResponse>('/crm/rules/config', payload, undefined, {
      ...(options || {}),
      context: { action: 'Update CRM rule config failed', endpoint: '/crm/rules/config' },
    }),
};

export default crmIntelligenceService;
