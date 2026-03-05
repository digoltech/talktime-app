import { ScrollView, Text, View, RefreshControl, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';

import { SalesSummary } from '@/components/dashboard/SalesSummary';
import { SalesTrends } from '@/components/dashboard/SalesTrends';
import { SalesByMonth } from '@/components/dashboard/SalesByMonth';
import { CommonHeader } from '@/components/common/CommonHeader';
import { Button } from '@/components/ui/Button';
import dashboardService from '@/services/dashboard.service';
import { useAuth } from '@/context/AuthContext';
import { notifyError } from '@/lib/toast';

type DashboardAnalyticsResponse = {
  analytics?: {
    summary?: any;
    trends?: any;
    byMonth?: any;
  };
};

export default function Dashboard() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<DashboardAnalyticsResponse['analytics'] | null>(null);
  const router = useRouter();
  const { accessToken } = useAuth();

  const loadAnalytics = useCallback(async (forceRefresh = false) => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const payload = await dashboardService.getAdminDashboard<DashboardAnalyticsResponse>(
        { include: ['kpis', 'analytics'], period: '30d' },
        { accessToken, forceRefresh },
      );
      setAnalytics(payload.analytics || null);
    } catch (error) {
      notifyError('Failed to load dashboard analytics');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const onRefresh = async () => {
    if (!accessToken) return;
    setRefreshing(true);
    dashboardService.clearAdminDashboardCache();
    await loadAnalytics(true);
    setRefreshing(false);
  };

  const getCurrentDate = () => {
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    };
    return new Date().toLocaleDateString('en-US', options);
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={['top']}>
      {/* Enhanced Header */}
      <View className="mb-4 border-b border-gray-300 dark:border-gray-600 ">
        <CommonHeader title="Analytics" description={getCurrentDate()} />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[isDark ? '#8B5CF6' : '#6366F1']}
            tintColor={isDark ? '#8B5CF6' : '#6366F1'}
            progressBackgroundColor={isDark ? '#1F2937' : '#FFFFFF'}
          />
        }
      >
        <View className="px-4 mb-4 flex-col gap-2">
          <Button
            variant="primary"
            size="small"
            title="Check Inventory Stats"
            onPress={() => router.push('/(tabs)/manager-home/NewPhoneInventory')}
          />
          <Button
            variant="secondary"
            size="small"
            title="Check Sales by store and brand"
            onPress={() => router.push('/(tabs)/manager-home/Analytics')}
          />
        </View>
        {/* Dashboard Components */}
        <View className="gap-4">
          <SalesSummary initialSummary={analytics?.summary ?? null} loading={loading} onRefresh={() => void loadAnalytics(true)} />
          <SalesTrends initialData={analytics?.trends ?? null} loading={loading} />
          <SalesByMonth initialData={analytics?.byMonth ?? null} loading={loading} />
        </View>

        {/* Footer Spacer */}
        <View className="h-4" />

        {/* Last Updated Info */}
        <View className="items-center py-4">
          <Text className="text-xs text-gray-400 dark:text-gray-600">
            Last updated:{' '}
            {new Date().toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
