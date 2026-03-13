import type { RequestOptions } from '@/services/core/types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('Inventory workflow request failed');

const inventoryWorkflowService = {
  createReservation: <TResponse = any>(payload: Record<string, unknown>, options?: RequestOptions) =>
    crud.post<TResponse>('/inventory-workflows/reservations', payload, undefined, {
      ...(options || {}),
      context: { action: 'Create reservation failed', endpoint: '/inventory-workflows/reservations' },
    }),
  listReservations: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/inventory-workflows/reservations', { params }, {
      ...(options || {}),
      context: { action: 'Load reservations failed', endpoint: '/inventory-workflows/reservations' },
    }),
  updateReservationStatus: <TResponse = any>(id: number | string, payload: Record<string, unknown>, options?: RequestOptions) =>
    crud.patch<TResponse>(`/inventory-workflows/reservations/${id}/status`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Update reservation failed', endpoint: `/inventory-workflows/reservations/${id}/status` },
    }),
  createWaitlist: <TResponse = any>(payload: Record<string, unknown>, options?: RequestOptions) =>
    crud.post<TResponse>('/inventory-workflows/waitlists', payload, undefined, {
      ...(options || {}),
      context: { action: 'Create waitlist failed', endpoint: '/inventory-workflows/waitlists' },
    }),
  listWaitlists: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/inventory-workflows/waitlists', { params }, {
      ...(options || {}),
      context: { action: 'Load waitlist failed', endpoint: '/inventory-workflows/waitlists' },
    }),
  updateWaitlistStatus: <TResponse = any>(id: number | string, payload: Record<string, unknown>, options?: RequestOptions) =>
    crud.patch<TResponse>(`/inventory-workflows/waitlists/${id}/status`, payload, undefined, {
      ...(options || {}),
      context: { action: 'Update waitlist failed', endpoint: `/inventory-workflows/waitlists/${id}/status` },
    }),
};

export default inventoryWorkflowService;
