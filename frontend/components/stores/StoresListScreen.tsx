import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import salesService from '@/services/sales.service';
import usersService from '@/services/users.service';
import storesService from '@/services/stores.service';
import { mapApiError } from '@/lib/errors/mapApiError';
import { notifyError, notifySuccess } from '@/lib/toast';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';

type Props = { initialTab?: 'closed' | 'open' };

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

export function StoresListScreen({ initialTab = 'open' }: Props) {
  const router = useRouter();
  const { accessToken, role, storeId } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const isAdmin = String(role || '').toUpperCase() === 'ADMIN';
  const isManager = String(role || '').toUpperCase() === 'STORE_MANAGER';

  const [tab, setTab] = useState<'closed' | 'open'>(initialTab);
  const [openStores, setOpenStores] = useState<any[]>([]);
  const [closedStores, setClosedStores] = useState<any[]>([]);
  const [openPage, setOpenPage] = useState(1);
  const [openTotalPages, setOpenTotalPages] = useState(1);
  const [closedPage, setClosedPage] = useState(1);
  const [closedTotalPages, setClosedTotalPages] = useState(1);
  const [todaySalesByStore, setTodaySalesByStore] = useState<Record<string, number>>({});
  const [staffCountByStore, setStaffCountByStore] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(
    async (quiet = false) => {
      if (!accessToken) return;
      try {
        if (!quiet) setLoading(true);
        setErrorMessage(null);
        const today = todayIso();

        if (isManager && storeId) {
          const [stRes, saRes, usRes] = await Promise.allSettled([
            storesService.getById<any>(storeId, undefined, { accessToken }),
            salesService.get<any>(
              '/sales',
              { params: { endDate: today, limit: 100, page: 1, startDate: today } },
              { accessToken },
            ),
            usersService.listByStore<any>(storeId, { limit: 100, page: 1 }, { accessToken }),
          ]);
          const store = stRes.status === 'fulfilled' ? (stRes.value.data?.data ?? stRes.value.data) : null;
          if (stRes.status === 'rejected') {
            setErrorMessage(mapApiError(stRes.reason, { action: 'Load stores' }).message);
          }
          setOpenStores(store ? [store] : []);
          setClosedStores([]);

          const sales = saRes.status === 'fulfilled' ? asList(saRes.value.data, ['sales', 'items']) : [];
          const todaySum = sales
            .filter(s => String(s.store?.id ?? s.storeId) === String(storeId))
            .reduce((acc, s) => acc + Number(s.totalPrice || 0), 0);
          setTodaySalesByStore({ [String(storeId)]: todaySum });

          const staff = usRes.status === 'fulfilled' ? asList(usRes.value.data, ['users', 'items']) : [];
          setStaffCountByStore({ [String(storeId)]: staff.length });
          return;
        }

        const [openRes, closedRes, saRes, usRes] = await Promise.allSettled([
          storesService.list<any>({ limit: 25, page: 1 }, { accessToken }),
          isAdmin ? storesService.listDeactivated<any>({ limit: 25, page: 1 }, { accessToken }) : Promise.resolve(null),
          salesService.get<any>(
            '/sales',
            { params: { endDate: today, limit: 100, page: 1, startDate: today } },
            { accessToken },
          ),
          isAdmin ? usersService.list<any>({ limit: 100, page: 1 }, { accessToken }) : Promise.resolve(null),
        ]);

        if (openRes.status === 'rejected') {
          setErrorMessage(mapApiError(openRes.reason, { action: 'Load stores' }).message);
        }
        setOpenStores(openRes.status === 'fulfilled' ? asList(openRes.value.data, ['stores', 'items']) : []);
        setOpenPage(1);
        setOpenTotalPages(
          openRes.status === 'fulfilled'
            ? Math.max(1, Number(openRes.value.data?.pagination?.totalPages ?? openRes.value.data?.totalPages ?? 1))
            : 1,
        );
        setClosedStores(
          closedRes.status === 'fulfilled' && closedRes.value ? asList(closedRes.value.data, ['stores', 'items']) : [],
        );
        setClosedPage(1);
        setClosedTotalPages(
          closedRes.status === 'fulfilled' && closedRes.value
            ? Math.max(1, Number(closedRes.value.data?.pagination?.totalPages ?? closedRes.value.data?.totalPages ?? 1))
            : 1,
        );

        const sales = saRes.status === 'fulfilled' ? asList(saRes.value.data, ['sales', 'items']) : [];
        const salesMap: Record<string, number> = {};
        for (const s of sales) {
          const sid = String(s.store?.id ?? s.storeId ?? '');
          if (!sid) continue;
          salesMap[sid] = (salesMap[sid] || 0) + Number(s.totalPrice || 0);
        }
        setTodaySalesByStore(salesMap);

        const users = usRes.status === 'fulfilled' && usRes.value ? asList(usRes.value.data, ['users', 'items']) : [];
        const staffMap: Record<string, number> = {};
        for (const u of users) {
          const sid = String(u.store?.id ?? u.storeId ?? '');
          if (!sid) continue;
          staffMap[sid] = (staffMap[sid] || 0) + 1;
        }
        setStaffCountByStore(staffMap);
      } catch (error) {
        notifyError(error, { fallbackMessage: 'Failed to load stores.' });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, isAdmin, isManager, storeId],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const visibleStores = useMemo(() => (tab === 'open' ? openStores : closedStores), [closedStores, openStores, tab]);
  const hasMoreStores = tab === 'open' ? openPage < openTotalPages : closedPage < closedTotalPages;

  const handleLoadMore = async () => {
    if (!accessToken || loadingMore || !hasMoreStores) return;
    try {
      setLoadingMore(true);
      if (tab === 'open') {
        const nextPage = openPage + 1;
        const res = await storesService.list<any>({ limit: 25, page: nextPage }, { accessToken });
        const rows = asList(res.data, ['stores', 'items']);
        setOpenStores(prev => [...prev, ...rows]);
        setOpenPage(nextPage);
        setOpenTotalPages(Math.max(1, Number(res.data?.pagination?.totalPages ?? res.data?.totalPages ?? nextPage)));
      } else if (isAdmin) {
        const nextPage = closedPage + 1;
        const res = await storesService.listDeactivated<any>({ limit: 25, page: nextPage }, { accessToken });
        const rows = asList(res.data, ['stores', 'items']);
        setClosedStores(prev => [...prev, ...rows]);
        setClosedPage(nextPage);
        setClosedTotalPages(Math.max(1, Number(res.data?.pagination?.totalPages ?? res.data?.totalPages ?? nextPage)));
      }
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to load more stores.' });
    } finally {
      setLoadingMore(false);
    }
  };

  const handleRestore = async (id: number | string) => {
    if (!accessToken || !isAdmin) return;
    try {
      await storesService.reactivate(id, { accessToken });
      notifySuccess('Store reopened');
      void load(true);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to reopen store.' });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 44 }}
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
        {/* Top bar matching mockup + back button */}
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-row items-center">
            <M.MoreCircleButton
              accessibilityLabel="Back"
              icon="chevron-left"
              isDark={isDark}
              onPress={() => router.back()}
            />
            <View className="ml-3">
              <Text className={`text-[13px] font-semibold ${M.muted}`}>
                {openStores.length} open · {closedStores.length} closed
              </Text>
              <Text className={`text-[28px] font-extrabold leading-8 ${M.ink}`}>Stores</Text>
            </View>
          </View>
          {isAdmin && (
            <M.MoreCircleButton
              accessibilityLabel="Add store"
              icon="plus"
              iconColor="#5B4BFF"
              isDark={isDark}
              onPress={() => router.push('/(tabs)/stores/AddStore')}
            />
          )}
        </View>

        {/* Pill tabs */}
        <View className="mb-5 flex-row justify-between">
          <Pressable
            onPress={() => setTab('open')}
            style={tab === 'open' ? undefined : M.soft}
            className={`h-11 w-[48.5%] flex-row items-center justify-center rounded-full ${
              tab === 'open' ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
            }`}
          >
            <Text className={`text-[14px] font-bold ${tab === 'open' ? 'text-white' : M.ink}`}>
              Open <Text className={tab === 'open' ? 'text-white/80' : 'text-[#5B4BFF]'}>{openStores.length}</Text>
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('closed')}
            style={tab === 'closed' ? undefined : M.soft}
            className={`h-11 w-[48.5%] flex-row items-center justify-center rounded-full ${
              tab === 'closed' ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
            }`}
          >
            <Text className={`text-[14px] font-bold ${tab === 'closed' ? 'text-white' : M.ink}`}>
              Closed{' '}
              <Text className={tab === 'closed' ? 'text-white/80' : 'text-[#5B4BFF]'}>{closedStores.length}</Text>
            </Text>
          </Pressable>
        </View>

        {/* Grouped store card */}
        {loading && !visibleStores.length ? (
          <ListSkeleton rows={4} showSearch={false} />
        ) : errorMessage && !visibleStores.length ? (
          <EmptyStateCard
            actionLabel="Retry"
            description={errorMessage}
            icon="alert-circle"
            iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
            iconColor="#D93025"
            onAction={() => void load(false)}
            title="Could not load stores"
          />
        ) : visibleStores.length === 0 ? (
          <View style={M.soft} className="items-center rounded-[24px] bg-white p-8 dark:bg-gray-900">
            <Feather name="shopping-bag" size={28} color="#9A96AE" />
            <Text className={`mt-3 text-[15px] font-bold ${M.ink}`}>
              {tab === 'open' ? 'No open stores' : 'No closed stores'}
            </Text>
            <Text className={`mt-1 text-center text-[12px] ${M.muted}`}>
              {tab === 'open' ? 'Add a branch using + above.' : 'Closed branches will show up here.'}
            </Text>
          </View>
        ) : (
          <View style={M.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            {visibleStores.map((st, idx) => {
              const sid = String(st.id);
              const staffCount = staffCountByStore[sid] ?? (Array.isArray(st.users) ? st.users.length : 0);
              const todayAmount = todaySalesByStore[sid] || 0;
              const loc = [st.address, st.city].filter(Boolean).join(', ');
              const subtitle = [loc || st.state || 'Store', staffCount > 0 ? `${staffCount} staff` : null]
                .filter(Boolean)
                .join(' · ');

              return (
                <Pressable
                  key={sid}
                  onPress={() => router.push(`/(tabs)/stores/StoreProfile?id=${sid}`)}
                  className={`flex-row items-center px-4 py-4 ${
                    idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                  }`}
                >
                  <View className="mr-3.5 h-11 w-11 items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50">
                    <Feather name="shopping-bag" size={18} color="#5B4BFF" />
                  </View>
                  <View className="mr-2 min-w-0 flex-1">
                    <Text numberOfLines={1} className={`text-[15px] font-extrabold ${M.ink}`}>
                      {st.name}
                    </Text>
                    <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${M.muted}`}>
                      {subtitle}
                    </Text>
                  </View>

                  {tab === 'open' ? (
                    <Text className={`mr-2 text-[14px] font-extrabold ${M.ink}`}>
                      {todayAmount > 0 ? `${M.formatLakhs(todayAmount)} today` : '₹0 today'}
                    </Text>
                  ) : isAdmin ? (
                    <Pressable
                      onPress={e => {
                        e.stopPropagation?.();
                        void handleRestore(sid);
                      }}
                      className="mr-2 rounded-full bg-[#E8F8EE] px-3 py-1.5"
                    >
                      <Text className="text-[12px] font-bold text-[#15803D]">Reopen</Text>
                    </Pressable>
                  ) : null}

                  <Feather name="chevron-right" size={16} color="#C3C0D0" />
                </Pressable>
              );
            })}
            {hasMoreStores && (
              <Pressable
                disabled={loadingMore}
                onPress={() => void handleLoadMore()}
                className="border-t border-gray-100 py-3.5 items-center dark:border-gray-800"
              >
                <Text className="text-[13px] font-bold text-[#5B4BFF]">
                  {loadingMore ? 'Loading more…' : 'Load more'}
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {isAdmin && tab === 'open' && !loading && (
          <Pressable
            onPress={() => router.push('/(tabs)/stores/AddStore')}
            className="mt-4 h-12 flex-row items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50"
          >
            <Feather name="plus" size={18} color="#5B4BFF" />
            <Text className="ml-2 text-[14px] font-extrabold text-[#5B4BFF]">Add store</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
