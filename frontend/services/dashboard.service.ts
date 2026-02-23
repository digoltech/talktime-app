import { createCrudService } from '@/services/core/request';
import type { RequestOptions } from '@/services/core/types';

const crud = createCrudService('Dashboard request failed');

const dashboardService = {
  ...crud,
  getSalesSummary: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/salesAnalytics/summary', { params }, {
      ...(options || {}),
      context: { action: 'Load sales summary failed', endpoint: '/salesAnalytics/summary' },
    }),
  getSalesTrends: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/salesAnalytics/trends', { params }, {
      ...(options || {}),
      context: { action: 'Load sales trends failed', endpoint: '/salesAnalytics/trends' },
    }),
  getSalesByMonth: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/salesAnalytics/by-month', { params }, {
      ...(options || {}),
      context: { action: 'Load monthly sales failed', endpoint: '/salesAnalytics/by-month' },
    }),
  getLowStockNewPhones: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/newPhones/low-stock', { params }, {
      ...(options || {}),
      context: { action: 'Load low stock data failed', endpoint: '/newPhones/low-stock' },
    }),
  getOldPhoneLiveStatus: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/oldPhones/live-status', { params }, {
      ...(options || {}),
      context: { action: 'Load old phone status failed', endpoint: '/oldPhones/live-status' },
    }),
  getOldPhonesByBrand: <TResponse = any>(params?: Record<string, unknown>, options?: RequestOptions) =>
    crud.get<TResponse>('/oldPhones/by-brand', { params }, {
      ...(options || {}),
      context: { action: 'Load phones by brand failed', endpoint: '/oldPhones/by-brand' },
    }),
};

export default dashboardService;
