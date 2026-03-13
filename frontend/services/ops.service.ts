import type { RequestOptions } from '@/services/core/types';
import type { OpsRules } from '@/types/ops.types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('Ops request failed');

const opsService = {
  getActionCenter: <TResponse = any>(options?: RequestOptions) =>
    crud.get<TResponse>('/ops/action-center', undefined, {
      ...(options || {}),
      context: { action: 'Load action center failed', endpoint: '/ops/action-center' },
    }),
  getRules: <TResponse = any>(params?: { storeId?: number }, options?: RequestOptions) =>
    crud.get<TResponse>('/ops/rules', { params }, {
      ...(options || {}),
      context: { action: 'Load ops rules failed', endpoint: '/ops/rules' },
    }),
  updateRules: <TResponse = any>(payload: { storeId?: number; rules: Partial<OpsRules> }, options?: RequestOptions) =>
    crud.put<TResponse>('/ops/rules', payload, undefined, {
      ...(options || {}),
      context: { action: 'Update ops rules failed', endpoint: '/ops/rules' },
    }),
  runAutomation: <TResponse = any>(options?: RequestOptions) =>
    crud.post<TResponse>('/ops/automation/run', {}, undefined, {
      ...(options || {}),
      context: { action: 'Run ops automation failed', endpoint: '/ops/automation/run' },
    }),
};

export default opsService;
