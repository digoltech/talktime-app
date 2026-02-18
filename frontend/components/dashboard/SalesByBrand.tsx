import { useEffect, useState } from 'react';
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
import Toast from 'react-native-toast-message';
import { BrandSelector } from '@/components/common/BrandSelector';
import { useAuth } from '@/context/AuthContext';
import api from '@/api/api';

interface SalesByBrandData {
  brandName: string;
  totalSales: number;
  totalRevenue: number;
  totalQuantity: number;
}

interface SalesByBrandsResponse {
  sales: SalesByBrandData[];
}

const screenWidth = Dimensions.get('window').width;

const SalesByBrand = () => {
  const { accessToken } = useAuth();
  const [salesData, setSalesData] = useState<SalesByBrandsResponse | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<string | undefined>(undefined);
  const [year, setYear] = useState(new Date().getFullYear());
  const [startMonth, setStartMonth] = useState('1');
  const [endMonth, setEndMonth] = useState('12');
  const [tempYear, setTempYear] = useState(year);
  const [tempStartMonth, setTempStartMonth] = useState(startMonth);
  const [tempEndMonth, setTempEndMonth] = useState(endMonth);
  const [isDateModalVisible, setIsDateModalVisible] = useState(false);
  const [isBreakdownModalVisible, setIsBreakdownModalVisible] = useState(false);
  const [loading, setLoading] = useState(true);

  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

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

  // Fetch Data
  useEffect(() => {
    const fetchSalesData = async () => {
      if (!accessToken) return;
      setLoading(true);
      try {
        const endpoint = selectedBrand
          ? `/salesAnalytics/by-brand/${encodeURIComponent(selectedBrand)}`
          : '/salesAnalytics/by-all-brands';

        const response = await api.get(endpoint, {
          headers: { Authorization: `Bearer ${accessToken}` },
          params: {
            startDate: `${year}-${startMonth.padStart(2, '0')}-01`,
            endDate: `${year}-${endMonth.padStart(2, '0')}-${new Date(year, parseInt(endMonth), 0).getDate()}`,
          },
        });

        // Normalize backend response
        const normalizedData = selectedBrand
          ? {
              sales: [
                {
                  brandName: response.data.brand || selectedBrand,
                  totalSales: response.data.totalSales,
                  totalRevenue: response.data.totalRevenue,
                  totalQuantity: response.data.totalQuantity,
                },
              ],
            }
          : { sales: response.data.brands || [] };

        setSalesData(normalizedData);
      } catch (error: any) {
        Toast.show({
          type: 'error',
          text1: 'Error',
          text2: error.response?.data?.message || 'Failed to load brand sales data',
        });
        setSalesData(null);
      } finally {
        setLoading(false);
      }
    };

    fetchSalesData();
  }, [accessToken, selectedBrand, year, startMonth, endMonth]);

  const handleConfirm = () => {
    if (parseInt(tempStartMonth) > parseInt(tempEndMonth)) {
      Toast.show({ type: 'error', text1: 'Start month must be before or equal to end month' });
      return;
    }
    setYear(tempYear);
    setStartMonth(tempStartMonth);
    setEndMonth(tempEndMonth);
    setIsDateModalVisible(false);
  };

  const currency = (n: number) => `₹${n.toLocaleString('en-IN')}`;

  if (loading) {
    return (
      <View className="items-center justify-center p-8 bg-white dark:bg-gray-900 rounded-2xl">
        <ActivityIndicator size="large" color={isDark ? '#8B5CF6' : '#6366F1'} />
        <Text className="text-sm text-gray-500 dark:text-gray-400 mt-3">Loading brand data...</Text>
      </View>
    );
  }

  if (!salesData || salesData.sales.length === 0) {
    return (
      <View className="p-8 bg-white dark:bg-gray-900 rounded-2xl items-center">
        <Text className="text-gray-500 dark:text-gray-400 text-center">
          No sales data found for the selected filters
        </Text>
      </View>
    );
  }

  const labels = salesData.sales.map(s => s.brandName);
  const data = salesData.sales.map(s => s.totalRevenue);
  const totalRevenue = salesData.sales.reduce((acc, s) => acc + s.totalRevenue, 0);
  const totalSales = salesData.sales.reduce((acc, s) => acc + s.totalSales, 0);
  const avgRevenuePerBrand = salesData.sales.length > 0 ? totalRevenue / salesData.sales.length : 0;

  const chartConfig = {
    backgroundGradientFrom: isDark ? '#111827' : '#fff',
    backgroundGradientTo: isDark ? '#111827' : '#fff',
    color: (opacity = 1) => (isDark ? `rgba(139,92,246,${opacity})` : `rgba(99,102,241,${opacity})`),
    barPercentage: 0.65,
    decimalPlaces: 0,
    propsForBackgroundLines: {
      strokeDasharray: '',
      stroke: isDark ? '#374151' : '#E5E7EB',
    },
  };

  return (
    <View className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden mb-6">
      {/* Header */}
      <View className="px-6 pt-6 pb-5 border-b border-gray-100 dark:border-gray-800">
        <View className="flex-row justify-between items-center">
          <View>
            <Text className="text-2xl font-bold text-gray-900 dark:text-white">Sales by Brand</Text>
            <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {selectedBrand ? `${selectedBrand}` : 'All Brands'} |{' '}
              {monthOptions.find(m => m.value === startMonth)?.label}–
              {monthOptions.find(m => m.value === endMonth)?.label} {year}
            </Text>
          </View>
          <Pressable
            onPress={() => setSelectedBrand(undefined)}
            className={`px-3 py-2 rounded-lg ${selectedBrand ? 'bg-indigo-600' : 'bg-gray-200 dark:bg-gray-700'}`}
          >
            <Text
              className={`text-sm font-semibold ${selectedBrand ? 'text-white' : 'text-gray-700 dark:text-gray-300'}`}
            >
              {selectedBrand ? 'Clear' : 'All'}
            </Text>
          </Pressable>
        </View>
        <View className="flex-row mt-4 gap-3">
          <View className="flex-1">
            <BrandSelector selectedBrand={selectedBrand} onSelectBrand={setSelectedBrand} />
          </View>
          <Pressable
            onPress={() => setIsDateModalVisible(true)}
            className="flex-1 px-4 py-3 bg-indigo-600 rounded-xl items-center justify-center"
          >
            <Text className="text-sm font-semibold text-white">Select Date Range</Text>
          </Pressable>
        </View>
      </View>

      {/* Summary Stats */}
      <View className="px-6 py-5 bg-gray-50 dark:bg-gray-800/50">
        <View className="flex-row gap-4">
          {[
            { label: 'Total Revenue', value: currency(totalRevenue) },
            { label: 'Total Sales', value: totalSales.toString() },
            { label: 'Avg / Brand', value: currency(avgRevenuePerBrand) },
          ].map((item, i) => (
            <View
              key={i}
              className="flex-1 bg-white dark:bg-gray-900/80 rounded-xl p-4 border border-gray-200 dark:border-gray-700"
            >
              <Text className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{item.label}</Text>
              <Text className="text-xl font-bold text-gray-900 dark:text-white">{item.value}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Chart */}
      <View className="px-6 py-5">
        <Text className="text-lg font-bold text-gray-900 dark:text-white mb-3">Revenue by Brand</Text>
        <View className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-700">
          {data.length > 0 ? (
            <BarChart
              yAxisSuffix=""
              data={{ labels, datasets: [{ data }] }}
              width={screenWidth - 60}
              height={260}
              yAxisLabel="₹"
              chartConfig={chartConfig}
              withInnerLines
              fromZero
              style={{ marginVertical: 8, borderRadius: 16 }}
            />
          ) : (
            <View className="h-[240px] items-center justify-center">
              <Text className="text-gray-400 dark:text-gray-500">No data available</Text>
            </View>
          )}
        </View>
      </View>

      {/* Breakdown */}
      <View className="px-6 pb-6">
        <Pressable
          onPress={() => setIsBreakdownModalVisible(true)}
          className="py-3.5 bg-indigo-600 rounded-xl items-center justify-center"
        >
          <Text className="text-sm font-semibold text-white">View Breakdown</Text>
        </Pressable>
      </View>

      {/* Breakdown Modal */}
      <Modal animationType="slide" transparent visible={isBreakdownModalVisible}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="bg-white dark:bg-gray-900 rounded-t-3xl p-6 max-h-[85%]">
            <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4">Brand Breakdown</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {salesData.sales.map((item, idx) => {
                const pct = totalRevenue > 0 ? (item.totalRevenue / totalRevenue) * 100 : 0;
                return (
                  <View
                    key={idx}
                    className="mb-4 p-4 bg-gray-50 dark:bg-gray-800/70 rounded-xl border border-gray-200 dark:border-gray-700"
                  >
                    <View className="flex-row justify-between mb-2">
                      <Text className="text-base font-semibold text-gray-900 dark:text-white">{item.brandName}</Text>
                      <Text className="text-base font-bold text-indigo-600 dark:text-indigo-400">
                        {currency(item.totalRevenue)}
                      </Text>
                    </View>
                    <View className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden mb-2">
                      <View
                        style={{ width: `${pct}%` }}
                        className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full"
                      />
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="text-sm text-gray-600 dark:text-gray-400">
                        {item.totalSales} sales | {item.totalQuantity} items
                      </Text>
                      <Text className="text-sm text-indigo-600 dark:text-indigo-400">{pct.toFixed(1)}%</Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
            <TouchableOpacity
              onPress={() => setIsBreakdownModalVisible(false)}
              className="mt-4 py-3.5 bg-gray-200 dark:bg-gray-700 rounded-xl"
            >
              <Text className="text-center text-base font-semibold text-gray-700 dark:text-gray-300">Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default SalesByBrand;
export { SalesByBrand };
