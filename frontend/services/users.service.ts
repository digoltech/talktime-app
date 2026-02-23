import { createCrudService } from '@/services/core/request';
import type { RequestConfig, RequestOptions } from '@/services/core/types';

import type { UserForm } from '@/types/user.types';

const crud = createCrudService('User request failed');

const usersService = {
  ...crud,
  list: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/users', { params }, { ...(options || {}), context: { action: 'Load users failed', endpoint: '/users' } }),
  listDeactivated: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/users/deactivated', { params }, {
      ...(options || {}),
      context: { action: 'Load deactivated users failed', endpoint: '/users/deactivated' },
    }),
  add: <TResponse = any>(payload: Partial<UserForm> | FormData, config?: RequestConfig, options?: RequestOptions) =>
    crud.post<TResponse>('/users/add', payload, config, {
      ...(options || {}),
      context: { action: 'Create user failed', endpoint: '/users/add' },
    }),
  getById: <TResponse = any>(id: string | number, params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>(`/users/${id}`, { params }, {
      ...(options || {}),
      context: { action: 'Load user failed', endpoint: `/users/${id}` },
    }),
  updateById: <TResponse = any>(id: string | number, payload: unknown, options?: RequestOptions) =>
    crud.put<TResponse>(`/users/${id}`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Update user failed', endpoint: `/users/${id}` },
    }),
  getMe: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/users/me', { params }, {
      ...(options || {}),
      context: { action: 'Load profile failed', endpoint: '/users/me' },
    }),
  updateMe: <TResponse = any>(payload: unknown, options?: RequestOptions) =>
    crud.patch<TResponse>('/users/me', payload, undefined, {
      ...(options || {}),
      context: { action: 'Update profile failed', endpoint: '/users/me' },
    }),
};

export default usersService;
