import { ScrollView, Text, View, RefreshControl, Pressable, Image, FlatList, InteractionManager } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import { useState, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { FontAwesome } from '@expo/vector-icons';
import { notifyError } from '@/lib/toast';
import { SkeletonBlock } from '@/components/feedback/SkeletonBlock';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import type { AdminTask } from '@/types/task.types';
import type { DiscountRequest } from '@/types/discountRequest.types';
import { HomeTaskPreview } from '@/components/tasks/HomeTaskPreview';
import { useDashboardSection } from '@/hooks/useDashboardSection';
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

type AdminHomeDashboardResponse = {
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
  tasks?: {
    items?: AdminTask[];
    pageInfo?: { nextCursor?: string | null; hasNextPage?: boolean };
  };
  discountRequests?: {
    items?: DiscountRequest[];
    pageInfo?: { nextCursor?: string | null; hasNextPage?: boolean };
  };
};

export default function AdminHome() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [refreshing, setRefreshing] = useState(false);
  const { accessToken } = useAuth();
  const router = useRouter();

  const criticalSections = useDashboardSection<AdminHomeDashboardResponse>({
    accessToken,
    include: ['recentSales', 'inventory'],
    limit: 10,
    revalidateIntervalMs: 15000,
  });
  const deferredSections = useDashboardSection<AdminHomeDashboardResponse>({
    accessToken,
    include: ['tasks', 'discountRequests'],
    immediate: false,
    limit: 8,
    revalidateIntervalMs: 20000,
  });

  const recentOldPhones = criticalSections.data?.inventory?.items?.oldPhones || [];
  const recentNewPhones = criticalSections.data?.inventory?.items?.newPhones || [];
  const recentSales = criticalSections.data?.recentSales?.items || [];
  const recentTasks = deferredSections.data?.tasks?.items || [];
  const recentDiscountRequests = deferredSections.data?.discountRequests?.items || [];
  const criticalLoading = criticalSections.loading && !criticalSections.data;
  const secondaryLoading = deferredSections.loading && !deferredSections.data;

  useEffect(() => {
    if (!accessToken) return;
    const handle = InteractionManager.runAfterInteractions(() => {
      void deferredSections.fetchSection(false, false);
    });

    return () => {
      handle.cancel();
    };
  }, [accessToken, deferredSections.fetchSection]);

  useEffect(() => {
    if (criticalSections.error) notifyError('Error fetching dashboard data');
  }, [criticalSections.error]);

  useEffect(() => {
    if (deferredSections.error) notifyError('Error fetching secondary dashboard data');
  }, [deferredSections.error]);

  const onRefresh = async () => {
    if (!accessToken) return;
    setRefreshing(true);
    await Promise.all([criticalSections.refresh(), deferredSections.refresh()]);
    setRefreshing(false);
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

  const ItemCard = ({ item, type }: { item: any; type: 'old' | 'new' | 'sale' }) => {
    const handlePress = () => {
      if (type === 'sale') {
        router.push(`/(tabs)/sales/SaleProfile?id=${item.id}`);
      } else {
        router.push(`/(tabs)/${type === 'old' ? 'oldPhone' : 'newPhone'}`);
      }
    };

    return (
      <Pressable onPress={handlePress} className="items-center mx-1 active:opacity-90">
        <View className="w-16 h-16 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
          {type === 'sale' ? (
            <View className="w-full h-full items-center justify-center bg-violet-50 dark:bg-violet-900/20">
              <Text className="text-xs font-bold text-violet-600 dark:text-violet-400">Sale</Text>
            </View>
          ) : item.basePhoto || item.photos?.[0] ? (
            <Image source={{ uri: item.basePhoto || item.photos?.[0] }} className="w-full h-full" resizeMode="cover" />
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
                {item.customer?.name || 'Customer'}
              </Text>
              <Text className="text-[10px] text-gray-500 dark:text-gray-500 mt-0.5" numberOfLines={1}>
                {item.status}
              </Text>
              <Text className="text-[11px] font-bold text-violet-600 dark:text-violet-400 mt-0.5">
                ₹{item.totalPrice?.toLocaleString('en-IN')}
              </Text>
            </>
          ) : (
            <>
              <Text className="text-[11px] font-medium text-gray-900 dark:text-white" numberOfLines={1}>
                {item.brand}
              </Text>
              <Text className="text-[10px] text-gray-500 dark:text-gray-500" numberOfLines={1}>
                {item.model}
              </Text>
              <Text className="text-[11px] font-bold text-violet-600 dark:text-violet-400 mt-0.5">
                ₹{(item.basePrice || item.finalPurchasePrice)?.toLocaleString('en-IN')}
              </Text>
            </>
          )}
        </View>
      </Pressable>
    );
  };

  const DiscountRequestCard = ({ item }: { item: DiscountRequest }) => {
    const statusClass =
      item.status === 'APPROVED'
        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
        : item.status === 'REJECTED'
          ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
          : item.status === 'MODIFIED'
            ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
            : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300';

    return (
      <Pressable
        onPress={() => router.push(`/(tabs)/admin-home/discountRequest/DiscountRequestProfile?id=${item.id}` as any)}
        className="mr-3 w-64 rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-800/70"
      >
        <View className="mb-3 flex-row items-start justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-sm font-bold text-gray-900 dark:text-white">Request #{item.id}</Text>
            <Text className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {item.customerName || 'Customer not provided'}
            </Text>
          </View>
          <Text className={`rounded-full px-2 py-1 text-[10px] font-bold ${statusClass}`}>{item.status}</Text>
        </View>

        <View className="rounded-xl bg-white px-3 py-2 dark:bg-gray-900">
          <View className="mb-1 flex-row justify-between">
            <Text className="text-[11px] text-gray-500 dark:text-gray-400">Type</Text>
            <Text className="text-[11px] font-semibold text-gray-800 dark:text-gray-200">
              {item.inventoryType.replaceAll('_', ' ')}
            </Text>
          </View>
          <View className="mb-1 flex-row justify-between">
            <Text className="text-[11px] text-gray-500 dark:text-gray-400">Original</Text>
            <Text className="text-[11px] font-semibold text-gray-800 dark:text-gray-200">
              ₹{item.originalPrice.toLocaleString('en-IN')}
            </Text>
          </View>
          <View className="flex-row justify-between">
            <Text className="text-[11px] text-gray-500 dark:text-gray-400">Requested</Text>
            <Text className="text-[11px] font-bold text-violet-600 dark:text-violet-400">
              ₹{item.requestedPrice.toLocaleString('en-IN')}
            </Text>
          </View>
        </View>

        <View className="mt-3 flex-row items-center justify-between">
          <Text className="text-[11px] text-gray-500 dark:text-gray-400" numberOfLines={1}>
            {item.store?.name || 'No store'}
          </Text>
          <Text className="text-[11px] font-medium text-gray-700 dark:text-gray-300" numberOfLines={1}>
            {item.employee?.name || 'No employee'}
          </Text>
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
        {/* Analytics Button - Single Row */}
        <Button
          title="Check Sales & Purchases Analytics"
          variant="primary"
          size="small"
          onPress={() => router.push('/(tabs)/admin-home/Dashboard')}
          style={{ flex: 1, marginHorizontal: 14 }}
        />

        {/* Action Icons - Single Row */}
        <View className="mt-4 px-4 pb-4">
          <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-md font-semibold text-gray-900 dark:text-white">Quick Actions</Text>
            </View>
            <View className="flex-row justify-around">
              <ActionIcon icon="mobile" label="New Phone" onPress={() => router.push('/(tabs)/newPhone')} />
              <ActionIcon
                icon="mobile-phone"
                label="Old Phone"
                onPress={() => router.push('/(tabs)/oldPhone')}
              />
              <ActionIcon icon="dollar" label="Sale" onPress={() => router.push('/(tabs)/sales')} />
              <ActionIcon icon="tasks" label="Actions" onPress={() => router.push('/settings/action-center' as any)} />
            </View>
          </View>
        </View>

        {/* Recent Sales */}
        <View className="px-4 pb-6 gap-4">
          <HomeTaskPreview
            tasks={recentTasks}
            loading={secondaryLoading}
            onViewAll={() => router.push('/(tabs)/admin-home/Tasks')}
          />

          <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-md font-semibold text-gray-900 dark:text-white">Recent Sales</Text>
              <Pressable onPress={() => router.push('/(tabs)/sales')}>
                <Text className="text-sm font-medium text-indigo-600 dark:text-indigo-400">View All</Text>
              </Pressable>
            </View>
            {criticalLoading ? (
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

          {/* New Phones */}
          <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-md font-semibold text-gray-900 dark:text-white">New Phones</Text>
              <Pressable onPress={() => router.push('/(tabs)/newPhone')}>
                <Text className="text-sm font-medium text-indigo-600 dark:text-indigo-400">View All</Text>
              </Pressable>
            </View>
            {criticalLoading ? (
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

          {/* Old Phones */}
          <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-lg font-semibold text-gray-900 dark:text-white">Old Phones</Text>
              <Pressable onPress={() => router.push('/(tabs)/oldPhone')}>
                <Text className="text-sm font-medium text-indigo-600 dark:text-indigo-400">View All</Text>
              </Pressable>
            </View>
            {criticalLoading ? (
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

          <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-lg font-semibold text-gray-900 dark:text-white">Discount Requests</Text>
              <Pressable onPress={() => router.push('/(tabs)/admin-home/discountRequest' as any)}>
                <Text className="text-sm font-medium text-indigo-600 dark:text-indigo-400">View All</Text>
              </Pressable>
            </View>
            {secondaryLoading ? (
              <View className="h-44 justify-center px-2">
                <SkeletonBlock height={72} rounded="lg" className="mb-3" />
                <SkeletonBlock width="74%" height={14} className="mb-2" />
                <SkeletonBlock width="48%" height={14} />
              </View>
            ) : recentDiscountRequests.length > 0 ? (
              <FlatList
                data={recentDiscountRequests.slice(0, 6)}
                renderItem={({ item }) => <DiscountRequestCard item={item} />}
                keyExtractor={item => item.id.toString()}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 2 }}
              />
            ) : (
              <View className="h-36 items-center justify-center">
                <Text className="text-sm text-gray-400 dark:text-gray-600">No discount requests yet</Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
