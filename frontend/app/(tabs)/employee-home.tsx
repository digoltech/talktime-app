import { useEffect, useMemo, useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FontAwesome } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import { SkeletonBlock } from '@/components/feedback/SkeletonBlock';
import { CommonHeader } from '@/components/common/CommonHeader';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { notifyError } from '@/lib/toast';
import dashboardService from '@/services/dashboard.service';

interface Phone {
  id: number;
  brand: string;
  model: string;
  basePrice?: number;
  finalPurchasePrice?: number;
  basePhoto?: string;
  photos?: string[];
}

interface Sale {
  id: number;
  customer?: { name: string };
  status: string;
  totalPrice?: number;
}

type EmployeeDashboardResponse = {
  kpis?: {
    totals?: {
      totalSales?: number;
    };
    inventory?: {
      totalNewPhones?: number;
      totalOldPhones?: number;
    };
  };
  recentSales?: {
    items?: Sale[];
    pageInfo?: { nextCursor?: string | null; hasNextPage?: boolean };
  };
  inventory?: {
    items?: {
      oldPhones?: Phone[];
      newPhones?: Phone[];
    };
    pageInfo?: { nextCursor?: string | null; hasNextPage?: boolean };
  };
};

function formatCurrency(value: number) {
  return `₹${value.toLocaleString('en-IN')}`;
}

export default function EmployeeHome() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { accessToken } = useAuth();

  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [recentOldPhones, setRecentOldPhones] = useState<Phone[]>([]);
  const [recentNewPhones, setRecentNewPhones] = useState<Phone[]>([]);
  const [recentSales, setRecentSales] = useState<Sale[]>([]);
  const [totalOldPhones, setTotalOldPhones] = useState(0);
  const [totalNewPhones, setTotalNewPhones] = useState(0);
  const [totalSales, setTotalSales] = useState(0);

  const fetchDashboardData = async () => {
    if (!accessToken) {
      setRecentOldPhones([]);
      setRecentNewPhones([]);
      setRecentSales([]);
      setTotalOldPhones(0);
      setTotalNewPhones(0);
      setTotalSales(0);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const payload = await dashboardService.getAdminDashboard<EmployeeDashboardResponse>(
        {
          include: ['kpis', 'recentSales', 'inventory'],
          limit: 10,
        },
        { accessToken },
      );

      const oldPhones = payload.inventory?.items?.oldPhones || [];
      const newPhones = payload.inventory?.items?.newPhones || [];
      const sales = payload.recentSales?.items || [];

      setRecentOldPhones(oldPhones);
      setRecentNewPhones(newPhones);
      setRecentSales(sales);
      setTotalOldPhones(payload.kpis?.inventory?.totalOldPhones || oldPhones.length);
      setTotalNewPhones(payload.kpis?.inventory?.totalNewPhones || newPhones.length);
      setTotalSales(payload.kpis?.totals?.totalSales || sales.length);
    } catch (error) {
      notifyError('Error fetching dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [accessToken]);

  const onRefresh = async () => {
    setRefreshing(true);
    dashboardService.clearAdminDashboardCache();
    await fetchDashboardData();
    setRefreshing(false);
  };

  const totalRevenue = useMemo(
    () => recentSales.reduce((sum, sale) => sum + (sale.totalPrice || 0), 0),
    [recentSales],
  );

  const getCurrentDate = () => {
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    };
    return new Date().toLocaleDateString('en-US', options);
  };

  const ActionIcon = ({
    icon,
    label,
    onPress,
  }: {
    icon: React.ComponentProps<typeof FontAwesome>['name'];
    label: string;
    onPress: () => void;
  }) => (
    <Pressable onPress={onPress} className="items-center mx-2 active:opacity-90">
      <View className="w-14 h-14 rounded-full bg-primary items-center justify-center">
        <FontAwesome name={icon} size={24} color="#f0f0f0" />
      </View>
      <Text className="text-[11px] font-medium text-gray-900 dark:text-white mt-2 text-center">{label}</Text>
    </Pressable>
  );

  const ItemCard = ({ item, type }: { item: Phone | Sale; type: 'old' | 'new' | 'sale' }) => {
    const handlePress = () => {
      if (type === 'sale') {
        router.push(`/(tabs)/sales/SaleProfile?id=${item.id}`);
        return;
      }

      router.push(`/(tabs)/${type === 'old' ? 'oldPhone' : 'newPhone'}`);
    };

    const phone = item as Phone;
    const sale = item as Sale;

    return (
      <Pressable onPress={handlePress} className="items-center mx-1 active:opacity-90">
        <View className="w-16 h-16 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
          {type === 'sale' ? (
            <View className="w-full h-full items-center justify-center bg-violet-50 dark:bg-violet-900/20">
              <Text className="text-xs font-bold text-violet-600 dark:text-violet-400">Sale</Text>
            </View>
          ) : phone.basePhoto || phone.photos?.[0] ? (
            <Image source={{ uri: phone.basePhoto || phone.photos?.[0] }} className="w-full h-full" resizeMode="cover" />
          ) : (
            <View className="w-full h-full items-center justify-center">
              <Text className="text-xs font-bold text-gray-500 dark:text-gray-500">Phone</Text>
            </View>
          )}
        </View>
        <View className="mt-2 w-20 items-center">
          {type === 'sale' ? (
            <>
              <Text className="text-[11px] font-medium text-gray-900 dark:text-white" numberOfLines={1}>
                {sale.customer?.name || 'Customer'}
              </Text>
              <Text className="text-[10px] text-gray-500 dark:text-gray-500 mt-0.5" numberOfLines={1}>
                {sale.status}
              </Text>
              <Text className="text-[11px] font-bold text-violet-600 dark:text-violet-400 mt-0.5">
                {formatCurrency(sale.totalPrice || 0)}
              </Text>
            </>
          ) : (
            <>
              <Text className="text-[11px] font-medium text-gray-900 dark:text-white" numberOfLines={1}>
                {phone.brand}
              </Text>
              <Text className="text-[10px] text-gray-500 dark:text-gray-500" numberOfLines={1}>
                {phone.model}
              </Text>
              <Text className="text-[11px] font-bold text-violet-600 dark:text-violet-400 mt-0.5">
                {formatCurrency(phone.basePrice || phone.finalPurchasePrice || 0)}
              </Text>
            </>
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={['top']}>
      <ScrollView
        className="flex-1"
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
        <View className="border-b border-gray-300 dark:border-gray-700">
          <CommonHeader title="Employee Dashboard" description={getCurrentDate()} />
        </View>

        <View className="px-4 py-4">
          <View className="flex-row gap-3">
            <View className="flex-1 bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
              <Text className="text-xs text-gray-500 dark:text-gray-400">Sales</Text>
              <Text className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{totalSales}</Text>
            </View>
            <View className="flex-1 bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
              <Text className="text-xs text-gray-500 dark:text-gray-400">New Phones</Text>
              <Text className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{totalNewPhones}</Text>
            </View>
            <View className="flex-1 bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
              <Text className="text-xs text-gray-500 dark:text-gray-400">Old Phones</Text>
              <Text className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{totalOldPhones}</Text>
            </View>
          </View>
        
        </View>

        <View className="px-4 pb-4">
          <Button
            title="Go To Sales"
            variant="primary"
            size="small"
            onPress={() => router.push('/(tabs)/sales')}
            style={{ flex: 1 }}
          />
        </View>

        <View className="px-4 pb-4">
          <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
            <Text className="text-md font-semibold text-gray-900 dark:text-white mb-3">Quick Actions</Text>
            <View className="flex-row justify-around">
              <ActionIcon icon="mobile" label="New Phone" onPress={() => router.push('/(tabs)/newPhone')} />
              <ActionIcon
                icon="mobile-phone"
                label="Old Phone"
                onPress={() => router.push('/(tabs)/oldPhone')}
              />
              <ActionIcon icon="dollar" label="Sale" onPress={() => router.push('/(tabs)/sales')} />
            </View>
          </View>
        </View>

        <View className="px-4 pb-6 gap-4">
          <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-md font-semibold text-gray-900 dark:text-white">Recent Sales</Text>
              <Pressable onPress={() => router.push('/(tabs)/sales')}>
                <Text className="text-sm font-medium text-indigo-600 dark:text-indigo-400">View All</Text>
              </Pressable>
            </View>
            {loading ? (
              <View className="h-32 justify-center px-2">
                <SkeletonBlock height={56} rounded="lg" className="mb-3" />
                <SkeletonBlock width="70%" height={16} className="mb-2" />
                <SkeletonBlock width="45%" height={14} />
              </View>
            ) : recentSales.length > 0 ? (
              <FlatList
                data={recentSales.slice(0, 5)}
                renderItem={({ item }) => <ItemCard item={item} type="sale" />}
                keyExtractor={item => item.id.toString()}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 4 }}
              />
            ) : (
              <View className="h-32 items-center justify-center">
                <Text className="text-sm text-gray-400 dark:text-gray-600">No sales yet</Text>
              </View>
            )}
          </View>

          <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-md font-semibold text-gray-900 dark:text-white">New Phones</Text>
              <Pressable onPress={() => router.push('/(tabs)/newPhone')}>
                <Text className="text-sm font-medium text-indigo-600 dark:text-indigo-400">View All</Text>
              </Pressable>
            </View>
            {loading ? (
              <View className="h-48 justify-center px-2">
                <SkeletonBlock height={80} rounded="lg" className="mb-3" />
                <SkeletonBlock width="82%" height={14} className="mb-2" />
                <SkeletonBlock width="56%" height={14} />
              </View>
            ) : recentNewPhones.length > 0 ? (
              <FlatList
                data={recentNewPhones.slice(0, 10)}
                renderItem={({ item }) => <ItemCard item={item} type="new" />}
                keyExtractor={item => item.id.toString()}
                numColumns={5}
                columnWrapperStyle={{ justifyContent: 'space-between', marginBottom: 12 }}
                scrollEnabled={false}
              />
            ) : (
              <View className="h-48 items-center justify-center">
                <Text className="text-sm text-gray-400 dark:text-gray-600">No new phones yet</Text>
              </View>
            )}
          </View>

          <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-lg font-semibold text-gray-900 dark:text-white">Old Phones</Text>
              <Pressable onPress={() => router.push('/(tabs)/oldPhone')}>
                <Text className="text-sm font-medium text-indigo-600 dark:text-indigo-400">View All</Text>
              </Pressable>
            </View>
            {loading ? (
              <View className="h-48 justify-center px-2">
                <SkeletonBlock height={80} rounded="lg" className="mb-3" />
                <SkeletonBlock width="82%" height={14} className="mb-2" />
                <SkeletonBlock width="56%" height={14} />
              </View>
            ) : recentOldPhones.length > 0 ? (
              <FlatList
                data={recentOldPhones.slice(0, 10)}
                renderItem={({ item }) => <ItemCard item={item} type="old" />}
                keyExtractor={item => item.id.toString()}
                numColumns={5}
                columnWrapperStyle={{ justifyContent: 'space-between', marginBottom: 12 }}
                scrollEnabled={false}
              />
            ) : (
              <View className="h-48 items-center justify-center">
                <Text className="text-sm text-gray-400 dark:text-gray-600">No old phones yet</Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
