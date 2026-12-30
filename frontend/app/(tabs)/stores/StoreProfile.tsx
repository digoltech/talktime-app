import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { notifyError } from '@/lib/toast';
import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import salesService from '@/services/sales.service';
import usersService from '@/services/users.service';
import storesService from '@/services/stores.service';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';

const asList = (raw: any, keys: string[]): any[] => {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'object') return [];
  for (const k of keys) {
    if (Array.isArray(raw[k])) return raw[k];
  }
  if (raw.data && typeof raw.data === 'object') {
    if (Array.isArray(raw.data)) return raw.data;
    for (const k of [...keys, 'items']) {
      if (Array.isArray(raw.data[k])) return raw.data[k];
    }
  }
  return [];
};

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatMonthYear = (iso?: string) => {
  if (!iso) return 'Not set';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not set';
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
};

export default function StoreProfileScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { accessToken, role, storeId: authStoreId } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const effectiveStoreId = role === 'STORE_MANAGER' && authStoreId ? String(authStoreId) : id;
  const canEdit = role === 'ADMIN' || (role === 'STORE_MANAGER' && String(authStoreId) === String(effectiveStoreId));
  const reportsRoute = role === 'ADMIN' ? '/(tabs)/admin-home/Analytics' : '/(tabs)/manager-home/Analytics';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [store, setStore] = useState<any>(null);
  const [todaySales, setTodaySales] = useState(0);
  const [totalStock, setTotalStock] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [staffCount, setStaffCount] = useState(0);
  const [waConfigured, setWaConfigured] = useState(false);
  const [waPhoneId, setWaPhoneId] = useState<string | null>(null);

  const load = useCallback(
    async (quiet = false) => {
      if (!accessToken || !effectiveStoreId) {
        setLoading(false);
        return;
      }
      try {
        if (!quiet) setLoading(true);
        const today = todayIso();
        const [stRes, waRes, saRes, npRes, usRes] = await Promise.allSettled([
          storesService.getById<any>(effectiveStoreId, undefined, { accessToken }),
          storesService.getWhatsAppConfig<any>(effectiveStoreId, { accessToken }),
          salesService.get<any>(
            '/sales',
            { params: { endDate: today, limit: 100, page: 1, startDate: today } },
            { accessToken },
          ),
          salesService.get<any>(
            '/newPhones',
            { params: { limit: 100, page: 1, storeId: effectiveStoreId } },
            { accessToken },
          ),
          usersService.listByStore<any>(effectiveStoreId, { limit: 100, page: 1 }, { accessToken }),
        ]);

        if (stRes.status === 'fulfilled') {
          const st = stRes.value.data?.data ?? stRes.value.data;
          setStore(st);
          if (usRes.status !== 'fulfilled') {
            setStaffCount(Array.isArray(st?.users) ? st.users.length : 0);
          }
        }
        if (waRes.status === 'fulfilled') {
          const wa = waRes.value.data?.data ?? waRes.value.data;
          setWaConfigured(Boolean(wa?.isConfigured));
          setWaPhoneId(wa?.whatsappPhoneNumberId ?? null);
        }
        if (saRes.status === 'fulfilled') {
          const sales = asList(saRes.value.data, ['sales', 'items']);
          const sum = sales
            .filter(s => String(s.store?.id ?? s.storeId) === String(effectiveStoreId))
            .reduce((acc, s) => acc + Number(s.totalPrice || 0), 0);
          setTodaySales(sum);
        }
        if (npRes.status === 'fulfilled') {
          const phones = asList(npRes.value.data, ['newPhones', 'phones', 'items']);
          const total = phones.reduce((acc, p) => acc + Number(p.totalStock ?? 0), 0);
          const low = phones.filter(p => Number(p.totalStock ?? 0) <= 2).length;
          setTotalStock(total);
          setLowStockCount(low);
        }
        if (usRes.status === 'fulfilled') {
          const users = asList(usRes.value.data, ['users', 'items']);
          setStaffCount(users.length);
        }
      } catch (error) {
        notifyError(error, { fallbackMessage: 'Failed to load store profile.' });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, effectiveStoreId],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const managerUser = Array.isArray(store?.users) ? store.users.find((u: any) => u.role === 'STORE_MANAGER') : null;
  const subtitle = [
    [store?.address, store?.city].filter(Boolean).join(', '),
    managerUser?.name ? `Manager ${managerUser.name}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const isOpen = store?.isActive !== false;

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <View className="flex-row items-center justify-between px-5 py-3">
        <M.MoreCircleButton
          accessibilityLabel="Back"
          icon="chevron-left"
          isDark={isDark}
          onPress={() => router.back()}
        />
        {canEdit && effectiveStoreId ? (
          <M.MoreCircleButton
            accessibilityLabel="Edit store"
            icon="edit-2"
            iconColor="#5B4BFF"
            isDark={isDark}
            onPress={() => router.push(`/(tabs)/stores/EditStoreProfile?id=${effectiveStoreId}`)}
          />
        ) : (
          <View className="w-11" />
        )}
      </View>

      {loading ? (
        <DetailSkeleton />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 44, paddingTop: 4 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load(true);
              }}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {/* Store Showcase Hero */}
          <View
            style={M.soft}
            className="mb-4 h-36 items-center justify-center rounded-[26px] bg-white dark:bg-gray-900"
          >
            <Feather name="shopping-bag" size={40} color="#7C7890" />
          </View>

          {/* Store Name + Open Pill */}
          <View className="mb-4 flex-row items-start justify-between">
            <View className="mr-3 min-w-0 flex-1">
              <Text className={`text-[24px] font-extrabold leading-7 ${M.ink}`}>{store?.name || 'Store'}</Text>
              <Text numberOfLines={2} className={`mt-1 text-[13px] ${M.muted}`}>
                {subtitle || 'Branch details'}
              </Text>
            </View>
            <View className={`mt-1 rounded-full px-3 py-1 ${isOpen ? 'bg-[#E8F8EE]' : 'bg-[#FDECEC]'}`}>
              <Text className={`text-[12px] font-bold ${isOpen ? 'text-[#15803D]' : 'text-[#D93025]'}`}>
                {isOpen ? '• Open' : '• Closed'}
              </Text>
            </View>
          </View>

          {/* 3 KPI Cards */}
          <View className="mb-5 flex-row justify-between">
            <View style={M.soft} className="w-[31.5%] rounded-[20px] bg-white p-3.5 dark:bg-gray-900">
              <Text className={`text-[12px] font-semibold ${M.muted}`}>Today</Text>
              <Text numberOfLines={1} className={`mt-1 text-[19px] font-extrabold ${M.ink}`}>
                {M.formatLakhs(todaySales)}
              </Text>
            </View>
            <View style={M.soft} className="w-[31.5%] rounded-[20px] bg-white p-3.5 dark:bg-gray-900">
              <Text className={`text-[12px] font-semibold ${M.muted}`}>Stock</Text>
              <Text numberOfLines={1} className={`mt-1 text-[19px] font-extrabold ${M.ink}`}>
                {totalStock}
              </Text>
            </View>
            <View style={M.soft} className="w-[31.5%] rounded-[20px] bg-white p-3.5 dark:bg-gray-900">
              <Text className={`text-[12px] font-semibold ${M.muted}`}>Staff</Text>
              <Text numberOfLines={1} className={`mt-1 text-[19px] font-extrabold ${M.ink}`}>
                {staffCount}
              </Text>
            </View>
          </View>

          {/* Grouped Action Rows */}
          <View style={M.soft} className="mb-5 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            <M.MoreMenuRow
              isFirst
              icon="users"
              iconBg="bg-[#EEECFF] dark:bg-violet-950/50"
              iconColor="#5B4BFF"
              title="Staff"
              subtitle={`${staffCount} ${staffCount === 1 ? 'person' : 'people'}`}
              onPress={() => router.push(`/(tabs)/stores/StoreUsers?id=${effectiveStoreId}`)}
            />
            <Pressable
              onPress={() => router.push(`/(tabs)/stores/WhatsAppConfig?id=${effectiveStoreId}` as any)}
              className="flex-row items-center border-t border-gray-100 px-4 py-3.5 dark:border-gray-800"
            >
              <View className="mr-3.5 h-10 w-10 items-center justify-center rounded-full bg-[#E8F8EE] dark:bg-emerald-950/50">
                <Feather name="message-circle" size={18} color="#15803D" />
              </View>
              <View className="mr-2 min-w-0 flex-1">
                <Text numberOfLines={1} className={`text-[15px] font-bold ${M.ink}`}>
                  WhatsApp business
                </Text>
                <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${M.muted}`}>
                  {waConfigured ? `Connected · ID ${waPhoneId || ''}` : 'Not configured'}
                </Text>
              </View>
              <View className={`mr-2 rounded-full px-2.5 py-0.5 ${waConfigured ? 'bg-[#E8F8EE]' : 'bg-[#FDF3E3]'}`}>
                <Text className={`text-[11px] font-bold ${waConfigured ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                  {waConfigured ? '• Live' : 'Setup'}
                </Text>
              </View>
              <Feather name="chevron-right" size={16} color="#C3C0D0" />
            </Pressable>
            <M.MoreMenuRow
              icon="box"
              iconBg="bg-[#F3F2F8] dark:bg-gray-800"
              iconColor={isDark ? '#FFFFFF' : '#15121F'}
              title="Stock"
              subtitle={`${totalStock} phones · ${lowStockCount} low`}
              onPress={() => router.push('/(tabs)/newPhone')}
            />
            <M.MoreMenuRow
              icon="bar-chart-2"
              iconBg="bg-[#F3F2F8] dark:bg-gray-800"
              iconColor={isDark ? '#FFFFFF' : '#15121F'}
              title="Reports"
              subtitle="This store only"
              onPress={() => router.push(`${reportsRoute}?storeId=${effectiveStoreId}` as any)}
            />
          </View>

          {/* Bottom Store Metadata Card */}
          <View style={M.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            <View className="flex-row items-center justify-between px-4 py-3.5">
              <Text className={`text-[14px] ${M.muted}`}>City</Text>
              <Text className={`text-[14px] font-extrabold ${M.ink}`}>
                {[store?.city, store?.state].filter(Boolean).join(', ') || 'Not set'}
              </Text>
            </View>
            <View className="flex-row items-center justify-between border-t border-gray-100 px-4 py-3.5 dark:border-gray-800">
              <Text className={`text-[14px] ${M.muted}`}>Pin code</Text>
              <Text className={`text-[14px] font-extrabold ${M.ink}`}>{store?.pinCode || 'Not set'}</Text>
            </View>
            <View className="flex-row items-center justify-between border-t border-gray-100 px-4 py-3.5 dark:border-gray-800">
              <Text className={`text-[14px] ${M.muted}`}>Opened</Text>
              <Text className={`text-[14px] font-extrabold ${M.ink}`}>{formatMonthYear(store?.createdAt)}</Text>
            </View>
            {!!store?.googleMapsLink && (
              <Pressable
                onPress={() => void Linking.openURL(store.googleMapsLink)}
                className="flex-row items-center justify-between border-t border-gray-100 px-4 py-3.5 dark:border-gray-800"
              >
                <Text className={`text-[14px] ${M.muted}`}>Location</Text>
                <Text className="text-[14px] font-bold text-[#5B4BFF]">Open Maps</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
