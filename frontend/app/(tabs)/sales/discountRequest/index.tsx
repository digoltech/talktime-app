import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { notifyError } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import * as Kit from '@/components/home/HomeKit';
import * as D from '@/components/discountRequest/discountKit';
import notificationsService from '@/services/crm/notifications.service';
import { DiscountRequest, DiscountStatus } from '@/types/discountRequest.types';
import { useDiscountRequestRouteBase } from '@/components/discountRequest/useDiscountRequestRouteBase';

type StatusTab = 'all' | 'done' | 'waiting';
type SubFilter = 'all' | 'mine' | 'today' | 'week';

interface DiscountListItem extends DiscountRequest {
  modifiedPrice?: number | null;
}

export default function DiscountRequestIndex() {
  const router = useRouter();
  const { accessToken, userId } = useAuth();
  const { baseHref } = useDiscountRequestRouteBase();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [requests, setRequests] = useState<DiscountListItem[]>([]);
  const [productNames, setProductNames] = useState<Record<string, string>>({});
  const [storeName, setStoreName] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState<StatusTab>('waiting');
  const [subFilter, setSubFilter] = useState<SubFilter>('all');

  const loadDiscounts = useCallback(async () => {
    if (!accessToken) return;
    setErrorMessage(null);
    const get: Kit.Get = async (url, params) =>
      (await notificationsService.get<any>(url, { params }, { accessToken })).data;

    try {
      const [drResult, newRes, oldRes, otherRes] = await Promise.allSettled([
        Kit.getAll(get, '/discountRequests', 'discountRequests'),
        Kit.getAll(get, '/newPhones', 'newPhones'),
        Kit.getAll(get, '/oldPhones', 'oldPhones'),
        Kit.getAll(get, '/otherInventory', 'otherInventories'),
      ]);

      if (drResult.status === 'fulfilled') {
        const items = drResult.value.items as DiscountListItem[];
        setRequests(items);
        if (items[0]?.store?.name) {
          setStoreName(items[0].store.name);
        }
      } else {
        setErrorMessage('Could not load discount requests. Pull to retry.');
        notifyError(drResult.reason, { title: 'Failed to load discounts' });
      }

      const nameMap: Record<string, string> = {};
      if (newRes.status === 'fulfilled') {
        newRes.value.items.forEach(p => {
          nameMap[`NEW_PHONE:${p.id}`] = p.model || p.name || '';
        });
      }
      if (oldRes.status === 'fulfilled') {
        oldRes.value.items.forEach(p => {
          nameMap[`OLD_PHONE:${p.id}`] = [p.brand, p.model].filter(Boolean).join(' ');
        });
      }
      if (otherRes.status === 'fulfilled') {
        otherRes.value.items.forEach(p => {
          nameMap[`OTHER_INVENTORY:${p.id}`] = p.name || p.model || '';
        });
      }
      setProductNames(nameMap);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      void loadDiscounts();
    }, [loadDiscounts]),
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void loadDiscounts();
  }, [loadDiscounts]);

  const waitingCount = useMemo(
    () => requests.filter(r => String(r.status).toUpperCase() === DiscountStatus.PENDING).length,
    [requests],
  );

  const visibleRequests = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfWeek = Kit.daysAgo(6);

    return requests.filter(item => {
      const status = String(item.status).toUpperCase();
      if (statusTab === 'waiting' && status !== DiscountStatus.PENDING) return false;
      if (statusTab === 'done' && status === DiscountStatus.PENDING) return false;

      const created = item.createdAt ? new Date(item.createdAt) : null;
      if (subFilter === 'today' && (!created || created < startOfToday)) return false;
      if (subFilter === 'week' && (!created || created < startOfWeek)) return false;
      if (subFilter === 'mine' && userId && Number(item.employee?.id) !== Number(userId)) return false;

      return true;
    });
  }, [requests, statusTab, subFilter, userId]);

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5B4BFF" />}
      >
        {/* Header */}
        <View className="flex-row items-end justify-between px-4 pb-3 pt-3">
          <View className="flex-1 pr-3">
            <Text className={`text-[13px] font-medium ${D.muted}`}>{storeName || 'My store'}</Text>
            <Text className={`mt-0.5 text-[30px] font-extrabold leading-[34px] tracking-tight ${D.ink}`}>
              Discounts
            </Text>
          </View>
          <Pressable
            accessibilityLabel="Ask discount"
            accessibilityRole="button"
            onPress={() => router.push(`${baseHref}/AddDiscountRequest` as any)}
            style={D.soft}
            className="h-11 w-11 items-center justify-center rounded-full bg-white dark:bg-gray-900"
          >
            <Feather name="plus" size={22} color="#5B4BFF" />
          </Pressable>
        </View>

        {/* Row 1 Status Pills */}
        <View className="flex-row gap-2.5 px-4 pb-3">
          <D.DiscountPillChip
            active={statusTab === 'waiting'}
            equal
            label={waitingCount > 0 ? `Waiting  ${waitingCount}` : 'Waiting'}
            onPress={() => setStatusTab('waiting')}
          />
          <D.DiscountPillChip active={statusTab === 'done'} equal label="Done" onPress={() => setStatusTab('done')} />
          <D.DiscountPillChip active={statusTab === 'all'} equal label="All" onPress={() => setStatusTab('all')} />
        </View>

        {/* Row 2 Secondary Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 16, paddingHorizontal: 16 }}
        >
          <D.DiscountPillChip
            active={subFilter === 'today'}
            label="Today"
            onPress={() => setSubFilter(prev => (prev === 'today' ? 'all' : 'today'))}
          />
          <D.DiscountPillChip
            active={subFilter === 'week'}
            label="This week"
            onPress={() => setSubFilter(prev => (prev === 'week' ? 'all' : 'week'))}
          />
          <D.DiscountPillChip
            active={subFilter === 'mine'}
            label="My requests"
            onPress={() => setSubFilter(prev => (prev === 'mine' ? 'all' : 'mine'))}
          />
        </ScrollView>

        {/* List Card */}
        {loading && !refreshing ? (
          <View
            style={D.soft}
            className="mx-4 items-center justify-center rounded-[24px] bg-white py-14 dark:bg-gray-900"
          >
            <ActivityIndicator size="small" color="#5B4BFF" />
            <Text className={`mt-3 text-[13px] ${D.muted}`}>Loading discounts...</Text>
          </View>
        ) : errorMessage ? (
          <View
            style={D.soft}
            className="mx-4 items-center justify-center rounded-[24px] bg-white px-6 py-12 dark:bg-gray-900"
          >
            <Text className={`text-center text-[14px] ${D.muted}`}>{errorMessage}</Text>
            <Pressable
              onPress={() => void loadDiscounts()}
              className="mt-4 h-10 items-center justify-center rounded-full bg-[#5B4BFF] px-5"
            >
              <Text className="text-[13px] font-bold text-white">Retry</Text>
            </Pressable>
          </View>
        ) : visibleRequests.length === 0 ? (
          <View
            style={D.soft}
            className="mx-4 items-center justify-center rounded-[24px] bg-white px-6 py-14 dark:bg-gray-900"
          >
            <View className="mb-3 h-12 w-12 items-center justify-center rounded-full bg-[#ECE9FF] dark:bg-violet-950/60">
              <Feather name="tag" size={20} color="#5B4BFF" />
            </View>
            <Text className={`text-[15px] font-bold ${D.ink}`}>No discount requests</Text>
            <Text className={`mt-1 text-center text-[13px] ${D.muted}`}>
              Tap + to ask a manager for a price discount.
            </Text>
          </View>
        ) : (
          <View style={D.soft} className="mx-4 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            {visibleRequests.map((item, idx) => {
              const firstName = item.customerName?.split(' ')[0] || item.employee?.name?.split(' ')[0] || 'Customer';
              const product = productNames[`${item.inventoryType}:${item.inventoryId}`] || `#${item.inventoryId}`;
              const badge = D.getDiscountStatusBadge(item.status, item.modifiedPrice);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => router.push(`${baseHref}/DiscountRequestProfile?id=${item.id}` as any)}
                  className={`flex-row items-center px-4 py-3.5 active:bg-[#F7F6FC] dark:active:bg-gray-800 ${
                    idx > 0 ? D.line : ''
                  }`}
                >
                  <View className="h-11 w-11 items-center justify-center rounded-full bg-[#ECE9FF] dark:bg-violet-950/60">
                    <Feather name="tag" size={18} color="#5B4BFF" />
                  </View>
                  <View className="ml-3 mr-2 min-w-0 flex-1">
                    <Text numberOfLines={1} className={`text-[15px] font-bold ${D.ink}`}>
                      {firstName} · {product}
                    </Text>
                    <Text numberOfLines={1} className={`mt-0.5 text-[13px] ${D.muted}`}>
                      {D.rupees(item.originalPrice)} → {D.rupees(item.requestedPrice)}
                    </Text>
                  </View>
                  <View className="flex-row items-center">
                    <D.DiscountStatusPill label={badge.label} tone={badge.tone} />
                    <Feather
                      name="chevron-right"
                      size={18}
                      color={isDark ? '#6B7280' : '#B8B5C6'}
                      style={{ marginLeft: 8 }}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
