import { useCallback, useEffect, useState } from 'react';

import dashboardService, { type AdminDashboardInclude } from '@/services/dashboard.service';

type UseDashboardSectionOptions = {
  accessToken?: string | null;
  include: AdminDashboardInclude[];
  limit?: number;
  period?: '7d' | '30d' | '90d' | '12m';
  immediate?: boolean;
};

export function useDashboardSection<TResponse>({
  accessToken,
  include,
  limit,
  period,
  immediate = true,
}: UseDashboardSectionOptions) {
  const [data, setData] = useState<TResponse | null>(null);
  const [loading, setLoading] = useState(Boolean(immediate));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const fetchSection = useCallback(
    async (forceRefresh = false) => {
      if (!accessToken) return null;
      setLoading(prev => (forceRefresh ? prev : prev || !data));
      setError(null);
      try {
        const response = await dashboardService.getAdminDashboard<TResponse>(
          {
            include,
            limit,
            period,
          },
          { accessToken, forceRefresh },
        );
        setData(response);
        return response;
      } catch (err) {
        setError(err);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [accessToken, data, include, limit, period],
  );

  const refresh = useCallback(async () => {
    if (!accessToken) return;
    setRefreshing(true);
    dashboardService.clearAdminDashboardCache();
    try {
      await fetchSection(true);
    } finally {
      setRefreshing(false);
    }
  }, [accessToken, fetchSection]);

  useEffect(() => {
    if (!immediate || !accessToken) return;
    void fetchSection();
  }, [accessToken, fetchSection, immediate]);

  return {
    data,
    error,
    fetchSection,
    loading,
    refresh,
    refreshing,
  };
}

