import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  Dimensions,
  Pressable,
  Modal,
  ScrollView,
  TouchableOpacity,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useColorScheme } from 'nativewind';
import { BarChart } from 'react-native-chart-kit';
import Toast from 'react-native-toast-message';
import { StoreSelector } from '@/components/common/StoreSelector';
import { useAuth } from '@/context/AuthContext';
import api from '@/api/api';

interface ByType {
  revenue: number;
  quantity: number;
  sales: number;
}

interface StoreData {
  storeId: number;
  storeName: string;
  totalRevenue: number;
  totalQuantity: number;
  totalSales: number;
  byType: {
    NEW_PHONE: ByType;
    OLD_PHONE: ByType;
    OTHER_INVENTORY: ByType;
  };
}

interface ApiResponse {
  message: string;
  totalStores: number;
  stores: StoreData[];
}

const screenWidth = Dimensions.get('window').width;

export const SalesByStore = () => {
  const { accessToken } = useAuth();
  const [salesData, setSalesData] = useState<StoreData[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string | ''>();
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isBreakdownVisible, setIsBreakdownVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [inventoryType, setInventoryType] = useState<'all' | 'NEW_PHONE' | 'OLD_PHONE' | 'OTHER_INVENTORY'>('all');

  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const currency = (n: number) => `₹${n.toLocaleString('en-IN')}`;
  const formatDate = (date: Date) => date.toISOString().split('T')[0];

  const fetchData = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const endpoint = selectedStoreId ? `/salesAnalytics/by-store/${selectedStoreId}` : '/salesAnalytics/by-store';
      const params: any = {};
      if (startDate) params.startDate = formatDate(startDate);
      if (endDate) params.endDate = formatDate(endDate);

      const response = await api.get(endpoint, {
        headers: { Authorization: `Bearer ${accessToken}` },
        params,
      });

      const result: ApiResponse = response.data;
      setSalesData(result.stores || []);
    } catch (error: any) {
      Toast.show({
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to load sales data',
        type: 'error',
      });
      setSalesData([]);
    } finally {
      setLoading(false);
    }
  }, [accessToken, selectedStoreId, startDate, endDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Filtered totals depending on selected inventory type
  const filteredData = salesData.map(store => {
    if (inventoryType === 'all') return store;
    const typeData = store.byType[inventoryType];
    return {
      ...store,
      totalRevenue: typeData.revenue,
      totalQuantity: typeData.quantity,
      totalSales: typeData.sales,
    };
  });

  const totalRevenue = filteredData.reduce((acc, s) => acc + s.totalRevenue, 0);
  const totalSales = filteredData.reduce((acc, s) => acc + s.totalSales, 0);
  const avgRevenue = filteredData.length ? totalRevenue / filteredData.length : 0;

  const labels = filteredData.map(s => s.storeName);
  const data = filteredData.map(s => s.totalRevenue);

  const chartConfig = {
    backgroundGradientFrom: isDark ? '#111827' : '#ffffff',
    backgroundGradientTo: isDark ? '#111827' : '#ffffff',
    color: (opacity = 1) => (isDark ? `rgba(139,92,246,${opacity})` : `rgba(79,70,229,${opacity})`),
    barPercentage: 0.7,
    decimalPlaces: 0,
    propsForBackgroundLines: {
      strokeDasharray: '',
      stroke: isDark ? '#374151' : '#E5E7EB',
      strokeWidth: 1,
    },
  };

  const inventoryOptions = [
    { key: 'all', label: 'All' },
    { key: 'NEW_PHONE', label: 'New Phones' },
    { key: 'OLD_PHONE', label: 'Old Phones' },
    { key: 'OTHER_INVENTORY', label: 'Other Inventory' },
  ];

  return (
    <ScrollView className="flex-1 bg-gray-50 dark:bg-gray-900" contentContainerStyle={{ paddingBottom: 100 }}>
      {/* Header */}
      <View className="px-5 pt-6 pb-4 border-b border-gray-100 dark:border-gray-800">
        <View className="flex-row justify-between items-center mb-2">
          <Text className="text-2xl font-bold text-gray-900 dark:text-white">Sales by Store</Text>
        </View>

        {/* Filters */}
        <View className="flex-row gap-3 mb-4">
          <View className="flex-1">
            <StoreSelector
              selectedStoreId={selectedStoreId}
              onSelectStore={setSelectedStoreId}
              defaultStoreName="Select a Store"
            />
          </View>
          <Pressable
            onPress={() => setIsModalVisible(true)}
            className="flex-1 bg-indigo-600 dark:bg-indigo-500 px-3 py-3 rounded-xl items-center justify-center"
          >
            <Text className="text-sm font-semibold text-white">Select Date Range</Text>
          </Pressable>
        </View>

        {/* Inventory Type Selector */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-1">
          {inventoryOptions.map(opt => (
            <Pressable
              key={opt.key}
              onPress={() => setInventoryType(opt.key as any)}
              className={`px-4 py-2 mr-2 rounded-full border ${
                inventoryType === opt.key
                  ? 'bg-indigo-600 border-indigo-600'
                  : 'bg-gray-100 dark:bg-gray-800 border-gray-300 dark:border-gray-700'
              }`}
            >
              <Text
                className={`text-sm font-semibold ${
                  inventoryType === opt.key ? 'text-white' : 'text-gray-700 dark:text-gray-300'
                }`}
              >
                {opt.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Date Range Modal */}
      <Modal animationType="slide" transparent visible={isModalVisible}>
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-t-2xl p-5 max-h-[80%]">
            <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4">Select Date Range</Text>
            {/* Start Date */}
            <Pressable
              onPress={() => setShowStartPicker(true)}
              className="p-3 mb-3 bg-gray-100 dark:bg-gray-800 rounded-xl"
            >
              <Text className="text-base text-gray-900 dark:text-white">
                {startDate ? formatDate(startDate) : 'Start Date'}
              </Text>
            </Pressable>
            {showStartPicker && (
              <DateTimePicker
                value={startDate || new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(e, date) => {
                  setShowStartPicker(false);
                  if (date) setStartDate(date);
                }}
              />
            )}

            {/* End Date */}
            <Pressable
              onPress={() => setShowEndPicker(true)}
              className="p-3 mb-5 bg-gray-100 dark:bg-gray-800 rounded-xl"
            >
              <Text className="text-base text-gray-900 dark:text-white">
                {endDate ? formatDate(endDate) : 'End Date'}
              </Text>
            </Pressable>
            {showEndPicker && (
              <DateTimePicker
                value={endDate || new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(e, date) => {
                  setShowEndPicker(false);
                  if (date) setEndDate(date);
                }}
              />
            )}

            {/* Buttons */}
            <View className="flex-row justify-between">
              <TouchableOpacity
                onPress={() => setIsModalVisible(false)}
                className="flex-1 py-3 bg-gray-200 dark:bg-gray-700 rounded-xl mr-2"
              >
                <Text className="text-center text-base font-semibold text-gray-700 dark:text-gray-300">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setIsModalVisible(false);
                  fetchData();
                }}
                className="flex-1 py-3 bg-indigo-600 dark:bg-indigo-500 rounded-xl"
              >
                <Text className="text-center text-base font-semibold text-white">Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Loader */}
      {loading ? (
        <View className="items-center justify-center p-8">
          <ActivityIndicator size="large" color={isDark ? '#8B5CF6' : '#6366F1'} />
          <Text className="text-gray-500 dark:text-gray-400 mt-3">Loading store data...</Text>
        </View>
      ) : filteredData.length === 0 ? (
        <View className="items-center justify-center py-16">
          <Text className="text-gray-500 dark:text-gray-400 text-center">No data available.</Text>
        </View>
      ) : (
        <>
          {/* Summary */}
          <View className="px-5 py-4">
            <View className="flex-row justify-between gap-3">
              {[
                { label: 'Total Revenue', value: currency(totalRevenue) },
                { label: 'Total Sales', value: totalSales },
                { label: 'Average Revenue', value: currency(avgRevenue) },
              ].map((item, idx) => (
                <View
                  key={idx}
                  className="flex-1 bg-white dark:bg-gray-900/60 rounded-xl p-4 border border-gray-100 dark:border-gray-700"
                >
                  <Text className="text-xs text-gray-500 dark:text-gray-400 uppercase mb-1">{item.label}</Text>
                  <Text className="text-lg font-bold text-gray-900 dark:text-white">{item.value}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Chart */}
          <View className="px-5 py-5">
            <Text className="text-lg font-bold text-gray-900 dark:text-white mb-3">
              Revenue by Store ({inventoryType === 'all' ? 'All' : inventoryType.replace('_', ' ')})
            </Text>
            <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700">
              <BarChart
                yAxisSuffix=""
                data={{ labels, datasets: [{ data }] }}
                width={screenWidth - 70}
                height={220}
                yAxisLabel="₹"
                chartConfig={chartConfig}
                style={{ borderRadius: 16 }}
                fromZero
              />
            </View>
          </View>

          {/* Breakdown Modal Trigger */}
          <View className="px-5 pb-6">
            <Pressable
              onPress={() => setIsBreakdownVisible(true)}
              className="py-3 bg-indigo-600 dark:bg-indigo-500 rounded-xl items-center"
            >
              <Text className="text-white font-semibold">View Store Breakdown</Text>
            </Pressable>
          </View>
        </>
      )}

      {/* Breakdown Modal */}
      <Modal visible={isBreakdownVisible} animationType="slide">
        <View className="flex-1 bg-white dark:bg-gray-900">
          <View className="p-5 border-b border-gray-200 dark:border-gray-800 flex-row justify-between items-center">
            <Text className="text-xl font-bold text-gray-900 dark:text-white">Store Breakdown</Text>
            <Pressable onPress={() => setIsBreakdownVisible(false)}>
              <Text className="text-indigo-600 dark:text-indigo-400 font-semibold">Close</Text>
            </Pressable>
          </View>
          <ScrollView className="p-5">
            {filteredData.map((store, idx) => {
              const percentage = totalRevenue > 0 ? (store.totalRevenue / totalRevenue) * 100 : 0;
              return (
                <View
                  key={idx}
                  className="mb-4 p-4 bg-gray-50 dark:bg-gray-800/60 rounded-xl border border-gray-100 dark:border-gray-700"
                >
                  <View className="flex-row justify-between mb-1">
                    <Text className="text-base font-semibold text-gray-900 dark:text-white">{store.storeName}</Text>
                    <Text className="text-indigo-600 dark:text-indigo-400 font-semibold">
                      {currency(store.totalRevenue)}
                    </Text>
                  </View>
                  <View className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden mb-1">
                    <View
                      className="h-full bg-gradient-to-r from-indigo-500 to-violet-500"
                      style={{ width: `${percentage}%` }}
                    />
                  </View>
                  <Text className="text-xs text-gray-500 dark:text-gray-400">
                    {store.totalSales} sales • {store.totalQuantity} items
                  </Text>
                </View>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
};
