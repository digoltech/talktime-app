import { ScrollView, Text, View, RefreshControl, Pressable, Image, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import { useState, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { FontAwesome } from '@expo/vector-icons';
import { notifyError } from '@/lib/toast';
import { SkeletonBlock } from '@/components/feedback/SkeletonBlock';
import api from '@/services/dashboard.service';
import { useAuth } from '@/context/AuthContext';
import { CommonHeader } from '@/components/common/CommonHeader';
import { Button } from '@/components/ui/Button';
import type { AdminTask } from '@/types/task.types';
import adminTasksService from '@/services/adminTasks.service';
import { HomeTaskPreview } from '@/components/tasks/HomeTaskPreview';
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

export default function Store_ManagerHome() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [refreshing, setRefreshing] = useState(false);
  const { accessToken, storeId } = useAuth();
  const router = useRouter();

  const [recentOldPhones, setRecentOldPhones] = useState<Phone[]>([]);
  const [recentNewPhones, setRecentNewPhones] = useState<Phone[]>([]);
  const [recentSales, setRecentSales] = useState<Sale[]>([]);
  const [recentTasks, setRecentTasks] = useState<AdminTask[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRecentData = async () => {
    if (!accessToken || !storeId) {
      setRecentOldPhones([]);
      setRecentNewPhones([]);
      setRecentSales([]);
      setRecentTasks([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const params = { limit: '10', page: '1', storeId };
      const [oldPhonesRes, newPhonesRes, salesRes, tasksRes] = await Promise.all([
        api.get('/oldPhones', {
          params,
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
        api.get('/newPhones', {
          params,
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
        api.get('/sales', {
          params,
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
        adminTasksService.list<any>({ includeResolved: true }, { accessToken }),
      ]);
      setRecentOldPhones(oldPhonesRes.data.oldPhones || []);
      setRecentNewPhones(newPhonesRes.data.newPhones || []);
      setRecentSales(salesRes.data.sales || []);
      setRecentTasks((tasksRes.data?.data || []) as AdminTask[]);
    } catch (error) {
      notifyError('Error fetching recent data');
      setRecentTasks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecentData();
  }, [accessToken, storeId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchRecentData();
    setRefreshing(false);
  };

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
        {/* Header Section */}
        <View className="border-b border-gray-300 dark:border-gray-600 ">
          <CommonHeader title="Store-Manager Dashboard" description={getCurrentDate()} />
        </View>

        {/* Analytics Button - Single Row */}
        <View className="px-4 py-6">
          <Button
            title="Check Sales & Purchases Analytics"
            variant="primary"
            size="small"
            onPress={() => router.push('/(tabs)/manager-home/Dashboard')}
            style={{ flex: 1 }}
          />
        </View>

        {/* Action Icons - Single Row */}
        <View className="mt-4 px-4 pb-4">
          <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-md font-semibold text-gray-900 dark:text-white">Quick Actions</Text>
            </View>
            <View className="flex-row justify-around">
              <ActionIcon icon="mobile" label="Add Phone" onPress={() => router.push('/(tabs)/newPhone/AddNewPhone')} />
              <ActionIcon
                icon="recycle"
                label="Add Phone"
                onPress={() => router.push('/(tabs)/oldPhone/AddOldPhone')}
              />
              <ActionIcon icon="dollar" label="Add Sale" onPress={() => router.push('/(tabs)/sales/add')} />
              <ActionIcon icon="user" label="Add Employee" onPress={() => router.push('/(tabs)/users/AddUser')} />
            </View>
          </View>
        </View>

        {/* Recent Sales */}
        <View className="px-4 pb-6 gap-4">
          <HomeTaskPreview
            tasks={recentTasks}
            loading={loading}
            onViewAll={() => router.push('/(tabs)/manager-home/Tasks')}
          />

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

          {/* New Phones */}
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

          {/* Old Phones */}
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
