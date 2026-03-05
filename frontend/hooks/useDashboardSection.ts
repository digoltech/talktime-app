import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import dashboardService, { type AdminDashboardInclude } from '@/services/dashboard.service';

type UseDashboardSectionOptions = {
  accessToken?: string | null;
  include: AdminDashboardInclude[];
  limit?: number;
  period?: '7d' | '30d' | '90d' | '12m';
  immediate?: boolean;
  revalidateOnFocus?: boolean;
  revalidateIntervalMs?: number;
};

export function useDashboardSection<TResponse>({
  accessToken,
  include,
  limit,
  period,
  immediate = true,
  revalidateOnFocus = true,
  revalidateIntervalMs = 0,
}: UseDashboardSectionOptions) {
  const includeToken = useMemo(() => [...include].sort().join(','), [include]);
  const stableInclude = useMemo(
    () => (includeToken ? (includeToken.split(',') as AdminDashboardInclude[]) : []),
    [includeToken],
  );
  const appStateRef = useRef(AppState.currentState);

  const [data, setData] = useState<TResponse | null>(null);
  const [loading, setLoading] = useState(Boolean(immediate));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const fetchSection = useCallback(
    async (forceRefresh = false, silent = false) => {
      if (!accessToken) return null;
      if (!silent) {
        setLoading(prev => (forceRefresh ? prev : prev || !data));
      }
      setError(null);
      try {
        const response = await dashboardService.getAdminDashboard<TResponse>(
          {
            include: stableInclude,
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
        if (!silent) setLoading(false);
      }
    },
    [accessToken, data, limit, period, stableInclude],
  );

  const refresh = useCallback(async () => {
    if (!accessToken) return;
    setRefreshing(true);
    try {
      await fetchSection(true, true);
    } finally {
      setRefreshing(false);
    }
  }, [accessToken, fetchSection]);

  useEffect(() => {
    if (!immediate || !accessToken) return;
    void fetchSection();
  }, [accessToken, fetchSection, immediate]);

  useEffect(() => {
    if (!revalidateOnFocus || !accessToken) return;
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (appStateRef.current.match(/inactive|background/) && nextAppState === 'active') {
        void fetchSection(true, true);
      }
      appStateRef.current = nextAppState;
    });
    return () => subscription.remove();
  }, [accessToken, fetchSection, revalidateOnFocus]);

  useEffect(() => {
    if (!revalidateIntervalMs || revalidateIntervalMs < 1000 || !accessToken) return;
    const timer = setInterval(() => {
      void fetchSection(true, true);
    }, revalidateIntervalMs);
    return () => clearInterval(timer);
  }, [accessToken, fetchSection, revalidateIntervalMs]);

  return {
    data,
    error,
    fetchSection,
    loading,
    refresh,
    refreshing,
  };
}
