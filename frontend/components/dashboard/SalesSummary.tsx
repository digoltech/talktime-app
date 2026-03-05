import { useCallback, useEffect, useState } from 'react';
import { View, Text, Dimensions, ScrollView, Pressable, Modal, FlatList } from 'react-native';
import { useColorScheme } from 'nativewind';
import { PieChart } from 'react-native-chart-kit';
import api from '@/services/dashboard.service';
import { useAuth } from '@/context/AuthContext';
import { FontAwesome } from '@expo/vector-icons';
import { notifyError } from '@/lib/toast';
import { CardSkeleton } from '@/components/feedback/CardSkeleton';
import { AdminExportModal } from '@/components/common/AdminExportModal';
import { Button } from '@/components/ui/Button';

const screenWidth = Dimensions.get('window').width;

const chartConfig = {
  backgroundGradientFrom: '#ffffff',
  backgroundGradientTo: '#ffffff',
  color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
  strokeWidth: 2,
};

const colorPalette = ['#6366F1', '#10B981', '#F59E0B', '#EC4899', '#3B82F6', '#EF4444', '#14B8A6'];

interface StoreBreakdown {
  storeId: number;
  storeName: string;
  inventoryType: string;
  totalSales: number;
  totalRevenue: number;
  totalQuantity: number;
}

interface BreakdownType {
  totalSales: number;
  totalRevenue: number;
  totalQuantity: number;
  stores: StoreBreakdown[];
}

interface SalesSummaryResponse {
  message: string;
  startDate: string | null;
  endDate: string | null;
  totalSummary: {
    totalSales: number;
    totalRevenue: number;
    totalQuantity: number;
  };
  breakdownByType: {
    oldPhone: BreakdownType;
    newPhone: BreakdownType;
    otherInventory: BreakdownType;
  };
}

type SalesSummaryProps = {
  initialSummary?: SalesSummaryResponse | null;
  loading?: boolean;
  onRefresh?: () => void;
};

export const SalesSummary = ({ initialSummary = null, loading: externalLoading = false, onRefresh }: SalesSummaryProps) => {
  const { accessToken } = useAuth();
  const [summary, setSummary] = useState<SalesSummaryResponse | null>(initialSummary);
  const [loading, setLoading] = useState(!initialSummary);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

  const fetchSummary = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const response = await api.get('/salesAnalytics/summary', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      setSummary(response.data);
      setLastUpdatedAt(new Date());
    } catch (error: any) {
      notifyError('Failed to load sales summary', { title: 'Error' });
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    setSummary(initialSummary);
    setLoading(!initialSummary);
  }, [initialSummary]);

  useEffect(() => {
    if (initialSummary) return;
    void fetchSummary();
  }, [fetchSummary, initialSummary]);

  const currency = (n: number) => `₹${n.toLocaleString('en-IN')}`;

  if (loading || externalLoading) return <CardSkeleton />;



  if (!summary) return null;

  const categories = [
    { key: 'Old Phone', data: summary.breakdownByType?.oldPhone },
    { key: 'New Phone', data: summary.breakdownByType?.newPhone },
    { key: 'Other Inventory', data: summary.breakdownByType?.otherInventory },
  ];

  const categoryData = categories
    .filter(c => c.data.totalRevenue > 0)
    .map((c, index) => ({
      name: c.key,
      value: c.data.totalRevenue,
      color: colorPalette[index % colorPalette.length],
      legendFontColor: isDark ? '#D1D5DB' : '#374151',
      legendFontSize: 13,
    }));

  const getSelectedData = () => categories.find(cat => cat.key === selectedCategory)?.data.stores || [];
  const summaryRows = [
    {
      section: 'TOTAL',
      category: 'All Categories',
      storeName: 'All Stores',
      totalSales: summary.totalSummary.totalSales,
      totalRevenue: summary.totalSummary.totalRevenue,
      totalQuantity: summary.totalSummary.totalQuantity,
      startDate: summary.startDate || '',
      endDate: summary.endDate || '',
    },
    ...categories.flatMap((category) =>
      category.data.stores.map((store) => ({
        section: 'BREAKDOWN',
        category: category.key,
        storeName: store.storeName,
        inventoryType: store.inventoryType,
        totalSales: store.totalSales,
        totalRevenue: store.totalRevenue,
        totalQuantity: store.totalQuantity,
        startDate: summary.startDate || '',
        endDate: summary.endDate || '',
      }))
    ),
  ];

  return (
    <>
      <ScrollView
        className={`flex-1 bg-gray-50 dark:bg-gray-900 rounded-2xl mt-4`}
        contentContainerStyle={{ paddingHorizontal: 0, paddingBottom: 12 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="px-5 pt-5 pb-4 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 mb-5">
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1">
              <Text className="text-2xl font-bold text-gray-900 dark:text-white">Sales Summary</Text>
              <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Comprehensive sales insights by category
              </Text>
              <View className="mt-2 flex-row items-center">
                <Text className="text-[11px] text-gray-500 dark:text-gray-400">
                  Last updated: {lastUpdatedAt ? lastUpdatedAt.toLocaleTimeString() : 'Waiting...'}
                </Text>
                <View className="ml-10" style={{ width: 120 }}>
                  <Button
                    title="Refresh"
                    variant="outline"
                    size="extra-small"
                    onPress={() => (onRefresh ? onRefresh() : void fetchSummary())}
                  />
                </View>
              </View>
            </View>
            <View style={{ minWidth: 118 }}>
              <AdminExportModal
                buttonLabel="Export"
                endpoint="/salesAnalytics/export"
                filters={{ reportType: 'SALES_SUMMARY', rows: summaryRows }}
                title="Export Sales Summary"
                description="Exports the current summary totals and store breakdown."
              />
            </View>
          </View>
        </View>

        {/* Summary Cards */}
        <View className="flex-column justify-between gap-3 mb-6">
          <View className="flex-1 bg-indigo-500/10 dark:bg-indigo-900/40 rounded-xl p-4 border border-indigo-300/30">
            <Text className="text-xs font-medium text-indigo-700 dark:text-indigo-300 uppercase">Total Revenue</Text>
            <Text className="text-xl font-bold text-gray-900 dark:text-white mt-1">
              {currency(summary.totalSummary.totalRevenue)}
            </Text>
          </View>
          <View className="flex-1 bg-emerald-500/10 dark:bg-emerald-900/40 rounded-xl p-4 border border-emerald-300/30">
            <Text className="text-xs font-medium text-emerald-700 dark:text-emerald-300 uppercase">Total Quantity</Text>
            <Text className="text-xl font-bold text-gray-900 dark:text-white mt-1">
              {summary.totalSummary.totalQuantity}
            </Text>
          </View>
          <View className="flex-1 bg-violet-500/10 dark:bg-violet-900/40 rounded-xl p-4 border border-violet-300/30">
            <Text className="text-xs font-medium text-violet-700 dark:text-violet-300 uppercase">Total Sales</Text>
            <Text className="text-xl font-bold text-gray-900 dark:text-white mt-1">
              {summary.totalSummary.totalSales}
            </Text>
          </View>
        </View>

        {/* Pie Chart */}
        {categoryData.length > 0 && (
          <View className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 mb-6">
            <Text className="text-lg font-bold text-gray-900 dark:text-white mb-3">Revenue by Category</Text>
            <PieChart
              data={categoryData}
              width={screenWidth - 72}
              height={220}
              chartConfig={{
                ...chartConfig,
                color: (opacity = 1) => (isDark ? `rgba(255, 255, 255, ${opacity})` : `rgba(0, 0, 0, ${opacity})`),
              }}
              accessor="value"
              backgroundColor="transparent"
              center={[10, 0]}
              paddingLeft="0"
              absolute
            />
          </View>
        )}

        {/* Category Buttons */}
        <View className="gap-4">
          {categories.map((cat, i) => (
            <Pressable
              key={i}
              onPress={() => setSelectedCategory(cat.key)}
              className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 flex-row justify-between items-center"
            >
              <View>
                <Text className="text-lg font-bold text-gray-900 dark:text-white">{cat.key}</Text>
                <Text className="text-sm text-gray-500 dark:text-gray-400">
                  {cat.data.stores.length} Stores | {currency(cat.data.totalRevenue)} Revenue
                </Text>
              </View>
              <FontAwesome name="chevron-right" size={16} color={isDark ? '#9CA3AF' : '#4B5563'} />
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {/* Breakdown Modal */}
      <Modal
        visible={!!selectedCategory}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedCategory(null)}
      >
        <View className="flex-1 bg-black/50 justify-end">
          <View
            className={`h-[80%] rounded-t-3xl ${
              isDark ? 'bg-gray-900' : 'bg-white'
            } p-5 border-t border-gray-200 dark:border-gray-700`}
          >
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-xl font-bold text-gray-900 dark:text-white">{selectedCategory} Breakdown</Text>
              <Pressable onPress={() => setSelectedCategory(null)}>
                <FontAwesome name="close" size={20} color={isDark ? '#E5E7EB' : '#374151'} />
              </Pressable>
            </View>

            <FlatList
              data={getSelectedData()}
              keyExtractor={item => item.storeId.toString()}
              renderItem={({ item }) => (
                <View className="bg-gray-50 dark:bg-gray-800/60 rounded-xl p-4 mb-3 border border-gray-100 dark:border-gray-700">
                  <View className="flex-row justify-between mb-2">
                    <Text className="text-base font-semibold text-gray-900 dark:text-white">{item.storeName}</Text>
                    <Text className="text-indigo-600 dark:text-indigo-400 font-bold">
                      {currency(item.totalRevenue)}
                    </Text>
                  </View>
                  <View className="flex-row justify-between mt-1">
                    <Text className="text-sm text-gray-600 dark:text-gray-400">{item.totalSales} Sales</Text>
                    <Text className="text-sm text-gray-600 dark:text-gray-400">{item.totalQuantity} Items</Text>
                  </View>
                </View>
              )}
              showsVerticalScrollIndicator={false}
            />
          </View>
        </View>
      </Modal>
    </>
  );
};

export default SalesSummary;
