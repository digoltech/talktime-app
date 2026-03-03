// components/dashboard/OldPhonesLiveStatus.tsx
import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ActivityIndicator, Dimensions, Pressable, ScrollView } from 'react-native';
import { useColorScheme } from 'nativewind';
import { PieChart } from 'react-native-chart-kit';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { notifyError } from '@/lib/toast';
import { CardSkeleton } from '@/components/feedback/CardSkeleton';

import { AdminExportModal } from '@/components/common/AdminExportModal';
import { StoreSelector } from '@/components/common/StoreSelector';
import { useAuth } from '@/context/AuthContext';
import api from '@/services/oldPhone.service';

const screenWidth = Dimensions.get('window').width;

/* -------------------------- Types -------------------------- */
interface LiveStatusResponse {
  totalOldPhones: number;
  purchasedOldPhones: number;
  pendingOldPhones: number;
  approvedOldPhones: number;
  totalValue: number;
  brands: Record<string, number>;
}

/* -------------------------- Component -------------------------- */
export const OldPhonesLiveStatus = () => {
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [data, setData] = useState<LiveStatusResponse | null>(null);
  const [selectedStoreId, setSelectedStoreId] = useState<string | ''>('');
  const [loading, setLoading] = useState(true);

  const chartOpacity = useSharedValue(1);
  const chartAnim = useAnimatedStyle(() => ({ opacity: chartOpacity.value }));

  const currency = (n: number) => `₹${n.toLocaleString('en-IN')}`;

  /* -------------------------- Fetch -------------------------- */
  const fetchLiveStatus = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    chartOpacity.value = withTiming(0.4, { duration: 200 });

    try {
      const params: any = {};
      if (selectedStoreId) params.storeId = selectedStoreId;

      const res = await api.get('/oldPhones/live-status', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params,
      });

      setData(res.data);
    } catch (err: any) {
      notifyError('Failed to load live status', { title: 'Error' });
      setData(null);
    } finally {
      chartOpacity.value = withTiming(1, { duration: 250 });
      setLoading(false);
    }
  }, [accessToken, selectedStoreId]);

  useEffect(() => {
    fetchLiveStatus();
  }, [fetchLiveStatus]);

  /* -------------------------- Derived -------------------------- */
  if (!data) {
    return null; // will be replaced by loading/empty below
  }

  const { totalOldPhones, purchasedOldPhones, pendingOldPhones, approvedOldPhones, totalValue, brands } = data;

  const brandEntries = Object.entries(brands);
  const pieData = brandEntries.map(([brand, count], i) => ({
    name: brand,
    count,
    color: `hsl(${i * 45}, 70%, 55%)`,
    legendFontColor: isDark ? '#D1D5DB' : '#4B5563',
    legendFontSize: 12,
  }));

  const totalBrands = brandEntries.length;
  const exportRows = [
    {
      selectedStoreId: selectedStoreId || '',
      totalOldPhones,
      purchasedOldPhones,
      pendingOldPhones,
      approvedOldPhones,
      totalValue,
      totalBrands,
    },
    ...brandEntries.map(([brand, count]) => ({
      selectedStoreId: selectedStoreId || '',
      brand,
      count,
      totalOldPhones,
      totalValue,
    })),
  ];

  /* -------------------------- UI -------------------------- */
  if (loading) return <CardSkeleton />;



  if (!data || totalOldPhones === 0) {
    return (
      <View className="bg-white dark:bg-gray-900 rounded-2xl p-6 mb-6 border border-gray-100 dark:border-gray-800">
        <Text className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Old Phones Live Status</Text>
        <Text className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          No active old phones found for the selected store.
        </Text>
        <StoreSelector selectedStoreId={selectedStoreId} onSelectStore={setSelectedStoreId} />
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-gray-50 dark:bg-gray-900" contentContainerStyle={{ paddingBottom: 100 }}>
      {/* Header */}
      <View className="px-5 pt-6 pb-4 border-b border-gray-100 dark:border-gray-800">
        <Text className="text-2xl font-bold text-gray-900 dark:text-white">Old Phones Live Status</Text>
        <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Real-time overview • {totalOldPhones} phone{totalOldPhones > 1 ? 's' : ''}
        </Text>

        {/* Store Selector */}
        <View className="mt-4">
          <StoreSelector selectedStoreId={selectedStoreId} onSelectStore={setSelectedStoreId} />
        </View>
        <View className="mt-4">
          <AdminExportModal
            buttonLabel="Export Live Status"
            endpoint="/salesAnalytics/export"
            filters={{ reportType: 'OLD_PHONE_LIVE_STATUS', rows: exportRows }}
            fullWidth
            title="Export Old Phone Live Status"
            description="Exports the current live status snapshot for the selected store."
          />
        </View>

        {/* Clear Filter */}
        {selectedStoreId && (
          <Pressable
            onPress={() => setSelectedStoreId('')}
            className="mt-3 px-4 py-2 bg-red-100 dark:bg-red-900/30 rounded-xl items-center"
          >
            <Text className="text-sm font-semibold text-red-700 dark:text-red-400">Clear Store Filter</Text>
          </Pressable>
        )}
      </View>

      {/* Stats Cards */}
      <View className="px-5 py-4">
        <View className="flex-row flex-wrap gap-3">
          {[
            {
              label: 'Total Phones',
              value: totalOldPhones.toString(),
              color: 'text-indigo-600 dark:text-indigo-400',
            },
            {
              label: 'Purchased',
              value: purchasedOldPhones.toString(),
              color: 'text-emerald-600 dark:text-emerald-400',
            },
            {
              label: 'Pending',
              value: pendingOldPhones.toString(),
              color: 'text-amber-600 dark:text-amber-400',
            },
            {
              label: 'Approved',
              value: approvedOldPhones.toString(),
              color: 'text-blue-600 dark:text-blue-400',
            },
            {
              label: 'Total Value',
              value: currency(totalValue),
              color: 'text-violet-600 dark:text-violet-400',
            },
            {
              label: 'Brands',
              value: totalBrands.toString(),
              color: 'text-pink-600 dark:text-pink-400',
            },
          ].map((stat, i) => (
            <View
              key={i}
              className="flex-1 min-w-[45%] bg-white dark:bg-gray-900/50 rounded-xl p-4 border border-gray-200 dark:border-gray-700"
            >
              <Text className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase mb-1">{stat.label}</Text>
              <Text className={`text-lg font-bold ${stat.color}`}>{stat.value}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Brand Distribution Pie Chart */}
      {brandEntries.length > 0 && (
        <Animated.View style={[chartAnim, { paddingHorizontal: 20, paddingVertical: 20 }]}>
          <Text className="text-lg font-bold text-gray-900 dark:text-white mb-3">Brand Distribution</Text>
          <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden p-4">
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <PieChart
                data={pieData}
                width={Math.max(screenWidth - 40, 300)}
                height={220}
                chartConfig={{
                  backgroundGradientFrom: isDark ? '#111827' : '#ffffff',
                  backgroundGradientTo: isDark ? '#111827' : '#ffffff',
                  color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
                }}
                accessor="count"
                backgroundColor="transparent"
                paddingLeft="15"
                absolute
                hasLegend={true}
                center={[0, 0]}
                style={{ borderRadius: 16 }}
              />
            </ScrollView>

            {/* Legend below chart */}
            <View className="mt-4 flex-row flex-wrap justify-center gap-3 px-2">
              {pieData.map((item, i) => (
                <View key={i} className="flex-row items-center">
                  <View className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: item.color }} />
                  <Text className="text-xs text-gray-600 dark:text-gray-400">
                    {item.name} ({item.count})
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </Animated.View>
      )}

      {/* Footer Note */}
      <View className="px-5 py-4">
        <Text className="text-xs text-gray-500 dark:text-gray-400 text-center italic">
          Data refreshes automatically on store change
        </Text>
      </View>
    </ScrollView>
  );
};

export default OldPhonesLiveStatus;
