import type { RequestOptions } from '@/services/core/types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('CRM notifications request failed');

const notificationsService = {
  ...crud,
  getUnreadCount: <TResponse = any>(options?: RequestOptions) =>
    crud.get<TResponse>('/notifications/unread-count', undefined, {
      ...(options || {}),
      context: { action: 'Load unread count failed', endpoint: '/notifications/unread-count' },
    }),
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(
      '/notifications',
      { params },
      {
        ...(options || {}),
        context: { action: 'Load notifications failed', endpoint: '/notifications' },
      },
    ),
  markAllRead: <TResponse = any>(options?: RequestOptions) =>
    crud.patch<TResponse>('/notifications/read-all', {}, undefined, {
      ...(options || {}),
      context: { action: 'Mark all notifications read failed', endpoint: '/notifications/read-all' },
    }),
  markRead: <TResponse = any>(id: number | string, options?: RequestOptions) =>
    crud.patch<TResponse>(`/notifications/${id}/read`, {}, undefined, {
      ...(options || {}),
      context: { action: 'Mark notification read failed', endpoint: `/notifications/${id}/read` },
    }),
};

export default notificationsService;
