import { createCrudService } from '@/services/core/request';
import type { RequestOptions } from '@/services/core/types';

const crud = createCrudService('Dashboard request failed');
const DASHBOARD_TTL_MS = 60 * 1000;

export type AdminDashboardInclude =
  | 'kpis'
  | 'analytics'
  | 'recentSales'
  | 'inventory'
  | 'tasks'
  | 'discountRequests';

type AdminDashboardQuery = {
  include?: AdminDashboardInclude[];
  period?: '7d' | '30d' | '90d' | '12m';
  limit?: number;
};

type DashboardCacheEntry = {
  expiresAt: number;
  data?: unknown;
  etag?: string;
  inFlight?: Promise<any>;
};

const dashboardCache = new Map<string, DashboardCacheEntry>();

const cacheKeyForDashboard = (query: AdminDashboardQuery | undefined, accessToken: string | null | undefined) => {
  const include = [...(query?.include || [])].sort().join(',');
  const period = query?.period || '30d';
  const limit = query?.limit ?? '';
  const tokenKey = accessToken ? accessToken.slice(-18) : 'anon';
  return `${tokenKey}|${include}|${period}|${limit}`;
};

const buildDashboardParams = (query?: AdminDashboardQuery) => ({
  ...(query?.include?.length ? { include: query.include.join(',') } : {}),
  ...(query?.period ? { period: query.period } : {}),
  ...(query?.limit ? { limit: query.limit } : {}),
});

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
  getAdminDashboard: <TResponse = any>(
    query?: AdminDashboardQuery,
    options?: RequestOptions & { forceRefresh?: boolean },
  ) => {
    const key = cacheKeyForDashboard(query, options?.accessToken);
    const now = Date.now();
    const cached = dashboardCache.get(key);

    if (!options?.forceRefresh) {
      if (cached?.data && cached.expiresAt > now) {
        return Promise.resolve(cached.data as TResponse);
      }
      if (cached?.inFlight) {
        return cached.inFlight as Promise<TResponse>;
      }
    }

    const requestPromise = crud
      .get<TResponse>('/dashboard/admin', {
        params: buildDashboardParams(query),
        headers: cached?.etag ? { 'If-None-Match': cached.etag } : undefined,
        validateStatus: (status) => status === 200 || status === 304,
      }, {
        ...(options || {}),
        context: { action: 'Load admin dashboard failed', endpoint: '/dashboard/admin' },
      })
      .then((response: any) => {
        if (response.status === 304 && cached?.data) {
          dashboardCache.set(key, {
            data: cached.data,
            etag: cached.etag,
            expiresAt: Date.now() + DASHBOARD_TTL_MS,
          });
          return cached.data as TResponse;
        }
        const responseEtag = response?.headers?.etag as string | undefined;
        dashboardCache.set(key, {
          data: response.data,
          etag: responseEtag || cached?.etag,
          expiresAt: Date.now() + DASHBOARD_TTL_MS,
        });
        return response.data;
      })
      .finally(() => {
        const latest = dashboardCache.get(key);
        if (!latest) return;
        dashboardCache.set(key, {
          data: latest.data,
          etag: latest.etag,
          expiresAt: latest.expiresAt,
        });
      });

    dashboardCache.set(key, { ...cached, inFlight: requestPromise, expiresAt: now + DASHBOARD_TTL_MS });
    return requestPromise;
  },
  clearAdminDashboardCache: () => {
    dashboardCache.clear();
  },
};

export default dashboardService;
