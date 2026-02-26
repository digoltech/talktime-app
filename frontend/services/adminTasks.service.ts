import type { RequestOptions } from '@/services/core/types';
import type { UpdateAdminTaskInput } from '@/types/task.types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('Admin tasks request failed');

const adminTasksService = {
  list: <TResponse = any>(params?: { status?: string; includeResolved?: boolean }, options?: RequestOptions) =>
    crud.get<TResponse>(
      '/admin-tasks',
      { params },
      {
        ...(options || {}),
        context: { action: 'Load tasks failed', endpoint: '/admin-tasks' },
      },
    ),
  update: <TResponse = any>(id: number | string, payload: UpdateAdminTaskInput, options?: RequestOptions) =>
    crud.patch<TResponse>(`/admin-tasks/${id}`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Update task failed', endpoint: `/admin-tasks/${id}` },
    }),
  remove: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.delete<TResponse>(`/admin-tasks/${id}`, undefined, {
      ...(options || {}),
      context: { action: 'Delete task failed', endpoint: `/admin-tasks/${id}` },
    }),
};

export default adminTasksService;
