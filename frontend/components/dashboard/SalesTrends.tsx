import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, Pressable, Dimensions, Modal, ScrollView, Platform } from 'react-native';
import { useColorScheme } from 'nativewind';
import { LineChart } from 'react-native-chart-kit';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import DateTimePicker from '@react-native-community/datetimepicker';
import { MaterialIcons } from '@expo/vector-icons';
import api from '@/services/dashboard.service';
import { useAuth } from '@/context/AuthContext';
import { notifyError } from '@/lib/toast';
import { CardSkeleton } from '@/components/feedback/CardSkeleton';
import { AdminExportModal } from '@/components/common/AdminExportModal';

interface ByType {
  revenue: number;
  quantity: number;
  sales: number;
}

interface TrendItem {
  period: string;
  label: string;
  totalRevenue: number;
  totalQuantity: number;
  totalSales: number;
  byType: {
    NEW_PHONE: ByType;
    OLD_PHONE: ByType;
    OTHER_INVENTORY: ByType;
  };
}

interface SalesTrendData {
  interval: string;
  totalSummary: {
    totalRevenue: number;
    totalQuantity: number;
    totalSales: number;
    byType: {
      NEW_PHONE: ByType;
      OLD_PHONE: ByType;
      OTHER_INVENTORY: ByType;
    };
  };
  trends: TrendItem[];
}

const screenWidth = Dimensions.get('window').width;

const formatPeriodLabel = (period: string, interval: 'daily' | 'weekly' | 'monthly'): string => {
  const date = new Date(period);
  if (interval === 'daily') {
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  } else if (interval === 'weekly') {
    const endDate = new Date(date);
    endDate.setDate(date.getDate() + 6);
    return `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}–${endDate.toLocaleDateString(
      'en-GB',
      { day: 'numeric', month: 'short' },
    )}`;
  } else {
    return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  }
};

type SalesTrendsProps = {
  initialData?: SalesTrendData | null;
  loading?: boolean;
};

export const SalesTrends = ({ initialData = null, loading: externalLoading = false }: SalesTrendsProps) => {
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [trends, setTrends] = useState<SalesTrendData | null>(initialData);
  const [interval, setInterval] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [inventoryType, setInventoryType] = useState<'all' | 'NEW_PHONE' | 'OLD_PHONE' | 'OTHER_INVENTORY'>('all');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [loading, setLoading] = useState(!initialData);
  const [isModalVisible, setModalVisible] = useState(false);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const chartOpacity = useSharedValue(1);
  const chartAnimatedStyles = useAnimatedStyle(() => ({ opacity: chartOpacity.value }));
  const formatDate = (d: Date | null) => (d ? d.toISOString().split('T')[0] : '');
  const skipInitialFetchRef = useRef(Boolean(initialData));

  // --- Fetch trends wrapped in useCallback for stability ---
  const fetchTrends = useCallback(async () => {
    if (!accessToken) return;
    try {
      setLoading(true);
      chartOpacity.value = withTiming(0.4, { duration: 200 });
      const params: any = { interval };
      if (startDate) params.startDate = formatDate(startDate);
      if (endDate) params.endDate = formatDate(endDate);
      const response = await api.get('/salesAnalytics/trends', {
        headers: { Authorization: `Bearer ${accessToken}` },
        params,
      });
      setTrends(
        response.data || {
          interval,
          totalSummary: {
            totalRevenue: 0,
            totalQuantity: 0,
            totalSales: 0,
            byType: {
              NEW_PHONE: { revenue: 0, quantity: 0, sales: 0 },
              OLD_PHONE: { revenue: 0, quantity: 0, sales: 0 },
              OTHER_INVENTORY: { revenue: 0, quantity: 0, sales: 0 },
            },
          },
          trends: [],
        },
      );
      chartOpacity.value = withTiming(1, { duration: 250 });
    } catch (error: any) {
      notifyError('Could not fetch analytics', { title: 'Error loading trends' });
      setTrends({
        interval,
        totalSummary: {
          totalRevenue: 0,
          totalQuantity: 0,
          totalSales: 0,
          byType: {
            NEW_PHONE: { revenue: 0, quantity: 0, sales: 0 },
            OLD_PHONE: { revenue: 0, quantity: 0, sales: 0 },
            OTHER_INVENTORY: { revenue: 0, quantity: 0, sales: 0 },
          },
        },
        trends: [],
      });
    } finally {
      setLoading(false);
    }
  }, [accessToken, interval, startDate, endDate]);

  useEffect(() => {
    setTrends(initialData);
    setLoading(!initialData);
    skipInitialFetchRef.current = Boolean(initialData);
  }, [initialData]);

  useEffect(() => {
    if (skipInitialFetchRef.current && interval === 'daily' && !startDate && !endDate) {
      skipInitialFetchRef.current = false;
      return;
    }
    void fetchTrends();
  }, [fetchTrends]);

  const currency = (n: number) => `₹${n.toLocaleString('en-IN')}`;

  if (loading || externalLoading) return <CardSkeleton />;

  if (!trends) return null;

  // Compute current trends based on selected inventoryType
  const currentTrends = trends.trends.map(trend => {
    if (inventoryType === 'all') {
      return trend;
    }
    const typeData = trend.byType[inventoryType];
    return {
      ...trend,
      totalRevenue: typeData.revenue,
      totalQuantity: typeData.quantity,
      totalSales: typeData.sales,
    };
  });

  const labels = currentTrends.map(t => formatPeriodLabel(t.period, interval));
  const data = currentTrends.map(t => t.totalRevenue);

  const chartConfig = {
    backgroundGradientFrom: isDark ? '#111827' : '#ffffff',
    backgroundGradientTo: isDark ? '#111827' : '#ffffff',
    color: (opacity = 1) => (isDark ? `rgba(139, 92, 246, ${opacity})` : `rgba(99, 102, 241, ${opacity})`),
    strokeWidth: 3,
    propsForDots: {
      r: '5',
      strokeWidth: '2',
      stroke: isDark ? '#8B5CF6' : '#6366F1',
      fill: isDark ? '#1F2937' : '#ffffff',
    },
    propsForBackgroundLines: {
      strokeDasharray: '',
      stroke: isDark ? '#374151' : '#E5E7EB',
      strokeWidth: 1,
    },
    decimalPlaces: 0,
  };

  // Compute stats based on selected inventoryType
  const currentTotalSummary =
    inventoryType === 'all'
      ? trends.totalSummary
      : {
          totalRevenue: trends.totalSummary.byType[inventoryType].revenue,
          totalQuantity: trends.totalSummary.byType[inventoryType].quantity,
          totalSales: trends.totalSummary.byType[inventoryType].sales,
          byType: trends.totalSummary.byType, // Keep full byType for reference
        };

  const totalRevenue = currentTotalSummary.totalRevenue;
  const totalSales = currentTotalSummary.totalSales;
  const avgRevenue = currentTrends.length ? totalRevenue / currentTrends.length : 0;
  const firstRevenue = currentTrends[0]?.totalRevenue || 0;
  const lastRevenue = currentTrends[currentTrends.length - 1]?.totalRevenue || 0;
  const growth = firstRevenue > 0 ? ((lastRevenue - firstRevenue) / firstRevenue) * 100 : 0;
  const isPositiveGrowth = growth >= 0;

  const inventoryOptions = [
    { key: 'all', label: 'All' },
    { key: 'NEW_PHONE', label: 'New Phones' },
    { key: 'OLD_PHONE', label: 'Old Phones' },
    { key: 'OTHER_INVENTORY', label: 'Other Inventory' },
  ];
  const trendRows = currentTrends.map((trend) => ({
    period: trend.period,
    label: formatPeriodLabel(trend.period, interval),
    interval,
    inventoryScope: inventoryType === 'all' ? 'ALL' : inventoryType,
    totalRevenue: trend.totalRevenue,
    totalSales: trend.totalSales,
    totalQuantity: trend.totalQuantity,
    startDate: formatDate(startDate),
    endDate: formatDate(endDate),
  }));

  return (
    <ScrollView className="flex-1 bg-gray-50 dark:bg-gray-900" contentContainerStyle={{ paddingBottom: 100 }}>
      {/* Header */}
      <View className="px-5 pt-6 pb-4 border-b border-gray-100 dark:border-gray-800">
        <View className="flex-row justify-between items-center mb-3">
          <Text className="text-2xl font-bold text-gray-900 dark:text-white">Sales Trends</Text>
          {currentTrends.length > 1 && (
            <View
              className={`px-3 py-1 rounded-xl ${
                isPositiveGrowth ? 'bg-emerald-100 dark:bg-emerald-900/30' : 'bg-red-100 dark:bg-red-900/30'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  isPositiveGrowth ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                }`}
              >
                {isPositiveGrowth ? '↑' : '↓'} {Math.abs(growth).toFixed(1)}%
              </Text>
            </View>
          )}
        </View>
        {/* Date pickers */}
        <View className="flex-row gap-3 mb-4">
          <Pressable
            onPress={() => setShowStartPicker(true)}
            className="flex-1 bg-gray-100 dark:bg-gray-800 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700"
          >
            <Text className={`text-sm ${startDate ? 'text-gray-900 dark:text-white' : 'text-gray-500'}`}>
              {startDate ? formatDate(startDate) : 'Start Date'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setShowEndPicker(true)}
            className="flex-1 bg-gray-100 dark:bg-gray-800 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700"
          >
            <Text className={`text-sm ${endDate ? 'text-gray-900 dark:text-white' : 'text-gray-500'}`}>
              {endDate ? formatDate(endDate) : 'End Date'}
            </Text>
          </Pressable>
        </View>
        {showStartPicker && (
          <DateTimePicker
            value={startDate || new Date()}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            onChange={(event, date) => {
              setShowStartPicker(false);
              if (date) setStartDate(date);
            }}
          />
        )}
        {showEndPicker && (
          <DateTimePicker
            value={endDate || new Date()}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            onChange={(event, date) => {
              setShowEndPicker(false);
              if (date) setEndDate(date);
            }}
          />
        )}
        {/* Interval selector */}
        <View className="flex-row bg-gray-100 dark:bg-gray-800 rounded-xl p-1 mt-1">
          {(['daily', 'weekly', 'monthly'] as const).map(int => (
            <Pressable
              key={int}
              onPress={() => setInterval(int)}
              className={`flex-1 py-2 rounded-lg items-center ${
                interval === int ? 'bg-indigo-600 dark:bg-indigo-500' : ''
              }`}
            >
              <Text
                className={`text-sm font-semibold capitalize ${
                  interval === int ? 'text-white' : 'text-gray-600 dark:text-gray-400'
                }`}
              >
                {int}
              </Text>
            </Pressable>
          ))}
        </View>
        {/* Inventory selector */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-3">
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
        <View className="mt-4">
          <AdminExportModal
            buttonLabel="Export Trends"
            endpoint="/salesAnalytics/export"
            filters={{ reportType: 'SALES_TRENDS', rows: trendRows }}
            fullWidth
            title="Export Sales Trends"
            description="Exports the current trend range, interval, and inventory filter."
          />
        </View>
      </View>
      {/* Stats */}
      <View className="px-5 py-4">
        <View className="flex-row justify-between gap-3">
          {[
            { label: 'Total Revenue', value: currency(totalRevenue), color: 'text-indigo-600 dark:text-indigo-400' },
            { label: 'Average Revenue', value: currency(avgRevenue), color: 'text-violet-600 dark:text-violet-400' },
            { label: 'Total Sales', value: totalSales.toString(), color: 'text-emerald-600 dark:text-emerald-400' },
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
      {/* Chart */}
      <Animated.View style={[chartAnimatedStyles, { paddingHorizontal: 20, paddingVertical: 20 }]}>
        <Text className="text-lg font-bold text-gray-900 dark:text-white mb-3">
          Revenue Trend ({inventoryType === 'all' ? 'All' : inventoryType.replace('_', ' ')})
        </Text>
        <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          {data && data.length ? (
            <LineChart
              data={{ labels, datasets: [{ data }] }}
              width={screenWidth - 72}
              height={220}
              yAxisLabel="₹"
              chartConfig={chartConfig}
              bezier
              fromZero
              style={{ borderRadius: 16 }}
            />
          ) : (
            <View className="h-[220px] items-center justify-center">
              <Text className="text-gray-400 dark:text-gray-500">No data available</Text>
            </View>
          )}
        </View>
      </Animated.View>
      {/* Breakdown Modal */}
      <View className="px-5 py-5">
        <Pressable onPress={() => setModalVisible(true)} className="bg-indigo-600 py-3 rounded-xl items-center">
          <Text className="text-white font-semibold text-sm">View Period Breakdown</Text>
        </Pressable>
      </View>
      <Modal visible={isModalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View className="flex-1 bg-black/40 justify-end">
          <View className="bg-white dark:bg-gray-900 rounded-t-3xl p-6 max-h-[80%]">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-lg font-bold text-gray-900 dark:text-white">
                Period Breakdown ({inventoryType === 'all' ? 'All' : inventoryType.replace('_', ' ')})
              </Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <MaterialIcons name="close" size={24} color={isDark ? '#9CA3AF' : '#4B5563'} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {currentTrends.map((trend, i) => {
                const percentage = totalRevenue > 0 ? (trend.totalRevenue / totalRevenue) * 100 : 0;
                const isHigh = percentage > (100 / currentTrends.length) * 1.2;
                return (
                  <View
                    key={i}
                    className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 border border-gray-100 dark:border-gray-700 mb-3"
                  >
                    <View className="flex-row justify-between mb-2">
                      <Text className="text-base font-semibold text-gray-900 dark:text-white">
                        {formatPeriodLabel(trend.period, interval)}
                      </Text>
                      <Text className="text-indigo-600 dark:text-indigo-400 font-semibold">
                        {currency(trend.totalRevenue)}
                      </Text>
                    </View>
                    <View className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full mb-2 overflow-hidden">
                      <View
                        className={`h-full ${
                          isHigh
                            ? 'bg-gradient-to-r from-emerald-500 to-emerald-600'
                            : 'bg-gradient-to-r from-indigo-500 to-violet-500'
                        }`}
                        style={{ width: `${percentage}%` }}
                      />
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="text-gray-600 dark:text-gray-400 text-xs">{trend.totalSales} sales</Text>
                      <Text className="text-gray-600 dark:text-gray-400 text-xs">{trend.totalQuantity} items</Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};
