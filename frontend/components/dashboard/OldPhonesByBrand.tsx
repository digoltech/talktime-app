// components/dashboard/OldPhonesByBrand.tsx
import React, { useEffect, useState, useCallback } from 'react';
import { notifyError } from '@/lib/toast';
import { CardSkeleton } from '@/components/feedback/CardSkeleton';
import {
  View,
  Text,
  ActivityIndicator,
  Dimensions,
  Pressable,
  Modal,
  ScrollView,
  Platform,
  TouchableOpacity,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useColorScheme } from 'nativewind';
import { BarChart } from 'react-native-chart-kit';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';

import { BrandSelector } from '@/components/common/BrandSelector';
import { StoreSelector } from '@/components/common/StoreSelector';
import { useAuth } from '@/context/AuthContext';
import api from '@/services/oldPhone.service';
import { AdminExportModal } from '@/components/common/AdminExportModal';

const screenWidth = Dimensions.get('window').width;

/* -------------------------- Types -------------------------- */
interface OldPhone {
  id: number;
  imei: string | null;
  brand: string;
  model: string;
  color: string | null;
  storage: string | null;
  ram: string | null;
  condition: string | null;
  purchaseStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  isPurchased: boolean;
  finalPurchasePrice: number | null;
  createdAt: string;
  store: { id: number; name: string };
}

interface BrandGroup {
  brand: string;
  count: number;
  phones: OldPhone[];
}

interface ByBrandResponse {
  message: string;
  brands: BrandGroup[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface SingleBrandResponse {
  message: string;
  brand: string;
  count: number;
  phones: OldPhone[];
  page: number;
  limit: number;
  totalPages: number;
}

/* -------------------------- Component -------------------------- */
export const OldPhonesByBrand = () => {
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [data, setData] = useState<ByBrandResponse | SingleBrandResponse | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<string | undefined>(undefined);
  const [selectedStoreId, setSelectedStoreId] = useState<string | ''>('');
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [loading, setLoading] = useState(true);
  const [breakdownVisible, setBreakdownVisible] = useState(false);

  const chartOpacity = useSharedValue(1);
  const chartAnim = useAnimatedStyle(() => ({ opacity: chartOpacity.value }));

  const currency = (n: number | null) => (n ? `₹${n.toLocaleString('en-IN')}` : '—');

  /* -------------------------- Fetch -------------------------- */
  const fetchData = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    chartOpacity.value = withTiming(0.4, { duration: 200 });

    try {
      const params: any = { page, limit };
      if (selectedStoreId) params.storeId = selectedStoreId;
      if (selectedBrand) params.brand = selectedBrand;

      const res = await api.get('/oldPhones/by-brand', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params,
      });

      setData(res.data);
    } catch (err: any) {
      notifyError('Failed to load old phones', { title: 'Error' });
      setData(null);
    } finally {
      chartOpacity.value = withTiming(1, { duration: 250 });
      setLoading(false);
    }
  }, [accessToken, selectedBrand, selectedStoreId, page, limit]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  /* -------------------------- Derived Data -------------------------- */
  const isGrouped = !selectedBrand && data && 'brands' in data;
  const brands = isGrouped ? (data as ByBrandResponse).brands : [];
  const singleBrandData = selectedBrand && data && 'phones' in data ? (data as SingleBrandResponse) : null;

  const allPhones = isGrouped ? brands.flatMap(b => b.phones) : singleBrandData?.phones || [];

  const totalCount = isGrouped ? (data as ByBrandResponse).total : singleBrandData?.count || 0;

  const chartLabels = isGrouped ? brands.map(b => b.brand) : allPhones.map(p => p.model.slice(0, 12));

  const chartData = isGrouped ? brands.map(b => b.count) : allPhones.map(p => 1); // Count per model
  const exportRows = allPhones.map((phone) => ({
    brand: phone.brand,
    model: phone.model,
    color: phone.color || '',
    ram: phone.ram || '',
    storage: phone.storage || '',
    condition: phone.condition || '',
    purchaseStatus: phone.purchaseStatus,
    isPurchased: phone.isPurchased ? 'Yes' : 'No',
    finalPurchasePrice: phone.finalPurchasePrice ?? '',
    storeName: phone.store.name,
    selectedBrand: selectedBrand || 'ALL',
    selectedStoreId: selectedStoreId || '',
  }));

  const chartConfig = {
    backgroundGradientFrom: isDark ? '#111827' : '#ffffff',
    backgroundGradientTo: isDark ? '#111827' : '#ffffff',
    color: (opacity = 1) => (isDark ? `rgba(139,92,246,${opacity})` : `rgba(99,102,241,${opacity})`),
    strokeWidth: 2,
    barPercentage: 0.7,
    decimalPlaces: 0,
    propsForBackgroundLines: {
      strokeDasharray: '',
      stroke: isDark ? '#374151' : '#E5E7EB',
      strokeWidth: 1,
    },
  };

  const inventoryOptions = [
    { key: 'all', label: 'All Brands' },
    ...(selectedBrand ? [{ key: selectedBrand, label: selectedBrand }] : []),
  ];

  /* -------------------------- UI -------------------------- */
  if (loading) return <CardSkeleton />;



  if (!data || totalCount === 0) {
    return (
      <View className="bg-white dark:bg-gray-900 rounded-2xl p-6 mb-6 border border-gray-100 dark:border-gray-800">
        <Text className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Old Phones by Brand</Text>
        <Text className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          No old phones found for the selected filters.
        </Text>
        <View className="flex-row gap-3">
          <View className="flex-1">
            <BrandSelector selectedBrand={selectedBrand} onSelectBrand={setSelectedBrand} />
          </View>
          <View className="flex-1">
            <StoreSelector selectedStoreId={selectedStoreId} onSelectStore={setSelectedStoreId} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-gray-50 dark:bg-gray-900" contentContainerStyle={{ paddingBottom: 100 }}>
      {/* Header */}
      <View className="px-5 pt-6 pb-4 border-b border-gray-100 dark:border-gray-800">
        <Text className="text-2xl font-bold text-gray-900 dark:text-white">Old Phones by Brand</Text>
        <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          {isGrouped ? 'All brands' : selectedBrand} • {totalCount} phone{totalCount > 1 ? 's' : ''}
        </Text>

        {/* Filters */}
        <View className="flex-row gap-3 mt-4">
          <View className="flex-1">
            <BrandSelector selectedBrand={selectedBrand} onSelectBrand={setSelectedBrand} />
          </View>
          <View className="flex-1">
            <StoreSelector selectedStoreId={selectedStoreId} onSelectStore={setSelectedStoreId} />
          </View>
        </View>
        <View className="mt-4">
          <AdminExportModal
            buttonLabel="Export Old Phones"
            endpoint="/salesAnalytics/export"
            filters={{ reportType: 'OLD_PHONE_INVENTORY_STATS', rows: exportRows }}
            fullWidth
            title="Export Old Phone Inventory"
            description="Exports the current old phone inventory view for the selected brand and store."
          />
        </View>

        {/* Clear Filters */}
        {(selectedBrand || selectedStoreId) && (
          <Pressable
            onPress={() => {
              setSelectedBrand(undefined);
              setSelectedStoreId('');
              setPage(1);
            }}
            className="mt-3 px-4 py-2 bg-red-100 dark:bg-red-900/30 rounded-xl items-center"
          >
            <Text className="text-sm font-semibold text-red-700 dark:text-red-400">Clear Filters</Text>
          </Pressable>
        )}
      </View>

      {/* Summary Cards */}
      <View className="px-5 py-4">
        <View className="flex-row justify-between gap-3">
          {[
            { label: 'Total Phones', value: totalCount.toString(), color: 'text-indigo-600 dark:text-indigo-400' },
            {
              label: 'Brands',
              value: isGrouped ? brands.length.toString() : '1',
              color: 'text-violet-600 dark:text-violet-400',
            },
            {
              label: 'Purchased',
              value: allPhones.filter(p => p.isPurchased).length.toString(),
              color: 'text-emerald-600 dark:text-emerald-400',
            },
          ].map((stat, i) => (
            <View
              key={i}
              className="flex-1 bg-white dark:bg-gray-900/50 rounded-xl p-4 border border-gray-200 dark:border-gray-700"
            >
              <Text className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase mb-1">{stat.label}</Text>
              <Text className={`text-lg font-bold ${stat.color}`}>{stat.value}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Bar Chart */}
      <Animated.View style={[chartAnim, { paddingHorizontal: 20, paddingVertical: 20 }]}>
        <Text className="text-lg font-bold text-gray-900 dark:text-white mb-3">
          {isGrouped ? 'Phones per Brand' : 'Phones per Model'}
        </Text>
        <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          {chartData.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <BarChart
                data={{ labels: chartLabels, datasets: [{ data: chartData }] }}
                width={Math.max(screenWidth - 40, chartLabels.length * 80)}
                height={220}
                yAxisLabel=""
                yAxisSuffix=""
                chartConfig={chartConfig}
                fromZero
                showValuesOnTopOfBars
                style={{ borderRadius: 16 }}
              />
            </ScrollView>
          ) : (
            <View className="h-[220px] items-center justify-center">
              <Text className="text-gray-400 dark:text-gray-500">No data</Text>
            </View>
          )}
        </View>
      </Animated.View>

      {/* Breakdown Button */}
      <View className="px-5 py-5">
        <Pressable onPress={() => setBreakdownVisible(true)} className="bg-indigo-600 py-3 rounded-xl items-center">
          <Text className="text-white font-semibold text-sm">View Phone Breakdown</Text>
        </Pressable>
      </View>

      {/* Breakdown Modal */}
      <Modal
        visible={breakdownVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setBreakdownVisible(false)}
      >
        <View className="flex-1 bg-black/40 justify-end">
          <View className="bg-white dark:bg-gray-900 rounded-t-3xl p-6 max-h-[80%]">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-lg font-bold text-gray-900 dark:text-white">
                Phone Breakdown ({isGrouped ? 'All Brands' : selectedBrand})
              </Text>
              <Pressable onPress={() => setBreakdownVisible(false)}>
                <MaterialIcons name="close" size={24} color={isDark ? '#9CA3AF' : '#4B5563'} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {(isGrouped ? brands : [{ brand: selectedBrand, phones: allPhones }]).map((group, i) => (
                <View key={i} className="mb-5">
                  {isGrouped && (
                    <Text className="text-base font-semibold text-indigo-600 dark:text-indigo-400 mb-2">
                      {group.brand} ({group.phones.length})
                    </Text>
                  )}
                  {group.phones.map(phone => {
                    const pct = totalCount > 0 ? (1 / totalCount) * 100 : 0;
                    return (
                      <View
                        key={phone.id}
                        className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 border border-gray-100 dark:border-gray-700 mb-3"
                      >
                        <View className="flex-row justify-between mb-2">
                          <Text className="text-base font-semibold text-gray-900 dark:text-white">{phone.model}</Text>
                          <Text className="text-indigo-600 dark:text-indigo-400 font-semibold">
                            {currency(phone.finalPurchasePrice)}
                          </Text>
                        </View>

                        <View className="flex-row gap-3 text-xs text-gray-600 dark:text-gray-400 mb-2">
                          <Text>
                            {phone.ram}/{phone.storage}
                          </Text>
                          <Text>•</Text>
                          <Text>{phone.color}</Text>
                          <Text>•</Text>
                          <Text>{phone.condition}</Text>
                        </View>

                        <View className="flex-row justify-between text-xs">
                          <Text className="text-gray-600 dark:text-gray-400">{phone.purchaseStatus}</Text>
                          <Text className="text-gray-600 dark:text-gray-400">{phone.store.name}</Text>
                        </View>

                        {phone.isPurchased && (
                          <View className="mt-2 px-2 py-1 bg-emerald-100 dark:bg-emerald-900/30 rounded-full self-start">
                            <Text className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              Purchased
                            </Text>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

export default OldPhonesByBrand;
