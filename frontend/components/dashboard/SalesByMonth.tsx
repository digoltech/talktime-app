// components/dashboard/SalesByMonth.tsx
import { useEffect, useState } from 'react';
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
  TouchableOpacity,
} from 'react-native';
import { useColorScheme } from 'nativewind';
import { BarChart } from 'react-native-chart-kit';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import api from '@/services/dashboard.service';
import { useAuth } from '@/context/AuthContext';
import { AdminExportModal } from '@/components/common/AdminExportModal';

interface MonthlySale {
  month: number;
  year: number;
  totalRevenue: number;
  totalSales: number;
  totalQuantity: number;
  byType: {
    NEW_PHONE: { revenue: number; quantity: number; sales: number };
    OLD_PHONE: { revenue: number; quantity: number; sales: number };
    OTHER_INVENTORY: { revenue: number; quantity: number; sales: number };
  };
}

interface SalesByMonthData {
  sales: MonthlySale[];
}

type SalesByMonthProps = {
  initialData?: SalesByMonthData | null;
  loading?: boolean;
};

const screenWidth = Dimensions.get('window').width;

export const SalesByMonth = ({ initialData = null, loading: externalLoading = false }: SalesByMonthProps) => {
  const { accessToken } = useAuth();
  const [monthlySales, setMonthlySales] = useState<SalesByMonthData | null>(initialData);
  const [year, setYear] = useState(new Date().getFullYear());
  const [startMonth, setStartMonth] = useState('1');
  const [endMonth, setEndMonth] = useState('12');
  const [inventoryType, setInventoryType] = useState<'NEW_PHONE' | 'OLD_PHONE' | 'OTHER_INVENTORY' | 'ALL'>('ALL');
  const [loading, setLoading] = useState(!initialData);
  const [isRangeModalVisible, setIsRangeModalVisible] = useState(false);
  const [isBreakdownModalVisible, setIsBreakdownModalVisible] = useState(false);
  const [tempYear, setTempYear] = useState(year);
  const [tempStartMonth, setTempStartMonth] = useState(startMonth);
  const [tempEndMonth, setTempEndMonth] = useState(endMonth);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const fadeAnim = useSharedValue(0);
  const fadeStyle = useAnimatedStyle(() => ({
    opacity: withTiming(fadeAnim.value, { duration: 250 }),
  }));

  useEffect(() => {
    setMonthlySales(initialData);
    setLoading(!initialData);
  }, [initialData]);

  useEffect(() => {
    const fetchMonthlySales = async () => {
      if (!accessToken) return;
      if (initialData && year === new Date().getFullYear() && startMonth === '1' && endMonth === '12' && inventoryType === 'ALL') {
        return;
      }
      setLoading(true);
      try {
        const response = await api.get('/salesAnalytics/by-month', {
          headers: { Authorization: `Bearer ${accessToken}` },
          params: { year, startMonth, endMonth, inventoryType },
        });
        setMonthlySales(response.data);
      } catch (error: any) {
        notifyError('Failed to load monthly sales', { title: 'Error' });
      } finally {
        setLoading(false);
      }
    };
    void fetchMonthlySales();
  }, [accessToken, year, startMonth, endMonth, inventoryType, initialData]);

  const currency = (n: number) => `₹${n.toLocaleString('en-IN')}`;

  const monthOptions = [
    { label: 'Jan', value: '1' },
    { label: 'Feb', value: '2' },
    { label: 'Mar', value: '3' },
    { label: 'Apr', value: '4' },
    { label: 'May', value: '5' },
    { label: 'Jun', value: '6' },
    { label: 'Jul', value: '7' },
    { label: 'Aug', value: '8' },
    { label: 'Sep', value: '9' },
    { label: 'Oct', value: '10' },
    { label: 'Nov', value: '11' },
    { label: 'Dec', value: '12' },
  ];

  if (loading || externalLoading) return <CardSkeleton />;



  if (!monthlySales || !monthlySales.sales.length) {
    return (
      <View className="p-8 bg-white dark:bg-gray-900 rounded-2xl items-center">
        <Text className="text-gray-500 dark:text-gray-400 text-center">
          No sales data found for this range or inventory type
        </Text>
      </View>
    );
  }

  // 🔹 Choose what to display in graph based on selected inventory type
  const filteredData = monthlySales.sales.map(s => {
    if (inventoryType === 'ALL') return s.totalRevenue;
    return s.byType[inventoryType]?.revenue || 0;
  });

  const labels = monthlySales.sales.map(
    s => monthOptions.find(m => m.value === String(s.month))?.label || s.month.toString(),
  );

  const chartConfig = {
    backgroundGradientFrom: isDark ? '#111827' : '#ffffff',
    backgroundGradientTo: isDark ? '#111827' : '#ffffff',
    color: (opacity = 1) => (isDark ? `rgba(139, 92, 246, ${opacity})` : `rgba(99, 102, 241, ${opacity})`),
    strokeWidth: 2,
    barPercentage: 0.55,
    decimalPlaces: 0,
    propsForBackgroundLines: {
      strokeDasharray: '',
      stroke: isDark ? '#374151' : '#E5E7EB',
    },
  };

  const totalRevenue = filteredData.reduce((a, b) => a + b, 0);
  const totalSales =
    inventoryType === 'ALL'
      ? monthlySales.sales.reduce((a, s) => a + s.totalSales, 0)
      : monthlySales.sales.reduce((a, s) => a + (s.byType[inventoryType]?.sales || 0), 0);
  const avgMonthly = monthlySales.sales.length > 0 ? totalRevenue / monthlySales.sales.length : 0;

  const handleConfirmRange = () => {
    if (parseInt(tempStartMonth) > parseInt(tempEndMonth)) {
      notifyError('Start month must be before or equal to end month' );
      return;
    }
    setYear(tempYear);
    setStartMonth(tempStartMonth);
    setEndMonth(tempEndMonth);
    setIsRangeModalVisible(false);
  };

  const handleCancelRange = () => {
    setTempYear(year);
    setTempStartMonth(startMonth);
    setTempEndMonth(endMonth);
    setIsRangeModalVisible(false);
  };
  const exportRows = monthlySales.sales.map((item) => ({
    month: monthOptions.find((m) => m.value === String(item.month))?.label || item.month,
    year: item.year,
    inventoryScope: inventoryType,
    totalRevenue: inventoryType === 'ALL' ? item.totalRevenue : item.byType[inventoryType]?.revenue || 0,
    totalSales: inventoryType === 'ALL' ? item.totalSales : item.byType[inventoryType]?.sales || 0,
    totalQuantity: inventoryType === 'ALL' ? item.totalQuantity : item.byType[inventoryType]?.quantity || 0,
    newPhoneRevenue: item.byType.NEW_PHONE.revenue,
    oldPhoneRevenue: item.byType.OLD_PHONE.revenue,
    otherInventoryRevenue: item.byType.OTHER_INVENTORY.revenue,
    rangeYear: year,
    startMonth,
    endMonth,
  }));

  return (
    <View className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden mb-6">
      {/* Header */}
      <View className="px-5 pt-5 pb-4 border-b border-gray-100 dark:border-gray-800">
        <View className="flex-row justify-between items-start">
          <View>
            <Text className="text-2xl font-bold text-gray-900 dark:text-white">Monthly Sales</Text>
            <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {monthOptions.find(m => m.value === startMonth)?.label}–
              {monthOptions.find(m => m.value === endMonth)?.label} {year}
            </Text>
          </View>
          <View style={{ minWidth: 124 }}>
            <AdminExportModal
              buttonLabel="Export"
              endpoint="/salesAnalytics/export"
              filters={{ reportType: 'SALES_BY_MONTH', rows: exportRows }}
              title="Export Monthly Sales"
              description="Exports the current month range and inventory selection."
            />
          </View>
        </View>
        <Pressable
          onPress={() => setIsRangeModalVisible(true)}
          className="mt-3 self-start px-4 py-2 bg-indigo-600 dark:bg-indigo-500 rounded-xl"
        >
          <Text className="text-sm font-semibold text-white">Select Range</Text>
        </Pressable>

        {/* Inventory Filter */}
        <View className="flex-row mt-4 justify-between">
          {[
            { label: 'All', value: 'ALL' },
            { label: 'New', value: 'NEW_PHONE' },
            { label: 'Old', value: 'OLD_PHONE' },
            { label: 'Other', value: 'OTHER_INVENTORY' },
          ].map(btn => (
            <Pressable
              key={btn.value}
              onPress={() => setInventoryType(btn.value as any)}
              className={`flex-1 mx-1 py-2 rounded-lg items-center ${
                inventoryType === btn.value ? 'bg-indigo-600 dark:bg-indigo-500' : 'bg-gray-200 dark:bg-gray-800'
              }`}
            >
              <Text
                className={`text-sm font-semibold ${
                  inventoryType === btn.value ? 'text-white' : 'text-gray-700 dark:text-gray-300'
                }`}
              >
                {btn.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Stats */}
      <View className="px-5 py-4 bg-gray-50 dark:bg-gray-800/50 flex-row justify-between">
        <View className="flex-1 mr-2 bg-white dark:bg-gray-900/50 rounded-xl p-3 border border-indigo-100 dark:border-gray-700">
          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-1">Total Revenue</Text>
          <Text className="text-lg font-bold text-gray-900 dark:text-white">{currency(totalRevenue)}</Text>
        </View>
        <View className="flex-1 mr-2 bg-white dark:bg-gray-900/50 rounded-xl p-3 border border-emerald-100 dark:border-gray-700">
          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-1">Total Sales</Text>
          <Text className="text-lg font-bold text-gray-900 dark:text-white">{totalSales}</Text>
        </View>
        <View className="flex-1 bg-white dark:bg-gray-900/50 rounded-xl p-3 border border-violet-100 dark:border-gray-700">
          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-1">Avg/Month</Text>
          <Text className="text-lg font-bold text-gray-900 dark:text-white">{currency(avgMonthly)}</Text>
        </View>
      </View>

      {/* Chart */}
      <View className="px-5 py-5">
        <Text className="text-lg font-bold text-gray-900 dark:text-white mb-3">Revenue Trend</Text>
        <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700">
          {filteredData.length > 0 ? (
            <BarChart
              yAxisSuffix=""
              data={{
                labels,
                datasets: [{ data: filteredData }],
              }}
              width={screenWidth - 60}
              height={240}
              yAxisLabel="₹"
              fromZero
              chartConfig={chartConfig}
              showValuesOnTopOfBars
              withInnerLines
              style={{ marginVertical: 8, borderRadius: 16 }}
            />
          ) : (
            <View className="h-[220px] items-center justify-center">
              <Text className="text-gray-400 dark:text-gray-500">No data available</Text>
            </View>
          )}
        </View>
      </View>

      {/* Breakdown */}
      <View className="px-5 pb-5">
        <Pressable
          onPress={() => {
            setIsBreakdownModalVisible(true);
            fadeAnim.value = 1;
          }}
          className="w-full py-3 bg-indigo-600 dark:bg-indigo-500 rounded-xl items-center"
        >
          <Text className="text-white font-semibold text-base">View Monthly Breakdown</Text>
        </Pressable>
      </View>

      {/* Breakdown Modal */}
      <Modal transparent visible={isBreakdownModalVisible} animationType="slide">
        <Animated.View className="flex-1 justify-end bg-black/50" style={fadeStyle}>
          <View className="bg-white dark:bg-gray-900 rounded-t-2xl p-5 max-h-[80%]">
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-xl font-bold text-gray-900 dark:text-white">Monthly Breakdown</Text>
              <Pressable onPress={() => setIsBreakdownModalVisible(false)}>
                <Text className="text-indigo-600 dark:text-indigo-400 font-semibold">Close</Text>
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {monthlySales.sales.map((item, i) => {
                const monthlyTotal =
                  inventoryType === 'ALL' ? item.totalRevenue : item.byType[inventoryType]?.revenue || 0;
                const percentage = totalRevenue > 0 ? (monthlyTotal / totalRevenue) * 100 : 0;
                const monthLabel = monthOptions.find(m => m.value === String(item.month))?.label || item.month;

                return (
                  <View
                    key={i}
                    className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 mb-3 border border-gray-100 dark:border-gray-700"
                  >
                    <View className="flex-row justify-between mb-2">
                      <Text className="text-base font-semibold text-gray-900 dark:text-white">
                        {monthLabel} {item.year}
                      </Text>
                      <Text className="text-base font-bold text-indigo-600 dark:text-indigo-400">
                        {currency(monthlyTotal)}
                      </Text>
                    </View>
                    <View className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden mb-2">
                      <View
                        className="h-full bg-gradient-to-r from-indigo-500 to-violet-500"
                        style={{ width: `${percentage}%` }}
                      />
                    </View>

                    {inventoryType === 'ALL' && (
                      <View className="mt-2">
                        {['NEW_PHONE', 'OLD_PHONE', 'OTHER_INVENTORY'].map(type => (
                          <View key={type} className="flex-row justify-between mb-1">
                            <Text className="text-sm text-gray-600 dark:text-gray-400">{type.replace('_', ' ')}</Text>
                            <Text className="text-sm font-semibold text-indigo-500 dark:text-indigo-400">
                              {currency(item.byType[type as keyof typeof item.byType].revenue)}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </Animated.View>
      </Modal>
    </View>
  );
};
