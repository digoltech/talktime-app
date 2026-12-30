import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';

import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import salesService from '@/services/sales.service';
import usersService from '@/services/users.service';
import { AppImage } from '@/components/ui/AppImage';
import { mapApiError } from '@/lib/errors/mapApiError';
import { notifyError, notifySuccess } from '@/lib/toast';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';

type Props = {
  initialTab?: 'active' | 'removed';
  scopedStoreId?: string;
};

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

const roleLabel = (r?: string) => (r === 'ADMIN' ? 'Owner' : r === 'STORE_MANAGER' ? 'Manager' : 'Staff');

export function StaffListScreen({ initialTab = 'active', scopedStoreId }: Props) {
  const router = useRouter();
  const { accessToken, role, storeId: authStoreId } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const isAdmin = role === 'ADMIN';
  const isManager = role === 'STORE_MANAGER';
  const effectiveStoreId = scopedStoreId || (isManager && authStoreId ? String(authStoreId) : '');

  const [tab, setTab] = useState<'active' | 'removed'>(initialTab);
  const [search, setSearch] = useState('');
  const [activeUsers, setActiveUsers] = useState<any[]>([]);
  const [removedUsers, setRemovedUsers] = useState<any[]>([]);
  const [activePage, setActivePage] = useState(1);
  const [activeTotalPages, setActiveTotalPages] = useState(1);
  const [removedPage, setRemovedPage] = useState(1);
  const [removedTotalPages, setRemovedTotalPages] = useState(1);
  const [storeTitle, setStoreTitle] = useState('');
  const [todayBillsByUser, setTodayBillsByUser] = useState<Record<string, number>>({});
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

        const [activeRes, removedRes, salesRes] = await Promise.allSettled([
          effectiveStoreId
            ? usersService.listByStore<any>(effectiveStoreId, { limit: 25, page: 1 }, { accessToken })
            : usersService.list<any>({ limit: 25, page: 1 }, { accessToken }),
          isAdmin ? usersService.listDeactivated<any>({ limit: 25, page: 1 }, { accessToken }) : Promise.resolve(null),
          salesService.get<any>(
            '/sales',
            { params: { endDate: today, limit: 100, page: 1, startDate: today } },
            { accessToken },
          ),
        ]);

        if (activeRes.status === 'fulfilled') {
          const list = asList(activeRes.value.data, ['users', 'items']);
          setActiveUsers(list);
          setActivePage(1);
          setActiveTotalPages(
            Math.max(1, Number(activeRes.value.data?.pagination?.totalPages ?? activeRes.value.data?.totalPages ?? 1)),
          );
          const sName = activeRes.value.data?.store?.name || list.find((u: any) => u.store?.name)?.store?.name || '';
          setStoreTitle(effectiveStoreId ? sName || `Store #${effectiveStoreId}` : 'All stores');
        } else {
          setErrorMessage(mapApiError(activeRes.reason, { action: 'Load staff' }).message);
          setActiveUsers([]);
        }

        if (removedRes.status === 'fulfilled' && removedRes.value) {
          const allRemoved = asList(removedRes.value.data, ['users', 'items']);
          setRemovedUsers(
            effectiveStoreId
              ? allRemoved.filter((u: any) => String(u.storeId ?? u.store?.id) === effectiveStoreId)
              : allRemoved,
          );
          setRemovedPage(1);
          setRemovedTotalPages(
            Math.max(
              1,
              Number(removedRes.value.data?.pagination?.totalPages ?? removedRes.value.data?.totalPages ?? 1),
            ),
          );
        } else {
          setRemovedUsers([]);
        }

        if (salesRes.status === 'fulfilled') {
          const sales = asList(salesRes.value.data, ['sales', 'items']);
          const billMap: Record<string, number> = {};
          for (const s of sales) {
            const uid = String(s.employeeId ?? s.employee?.id ?? '');
            if (!uid) continue;
            billMap[uid] = (billMap[uid] || 0) + 1;
          }
          setTodayBillsByUser(billMap);
        }
      } catch (error) {
        notifyError(error, { fallbackMessage: 'Failed to load staff.' });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, effectiveStoreId, isAdmin],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const visibleList = useMemo(() => {
    const source = tab === 'active' ? activeUsers : removedUsers;
    const q = search.trim().toLowerCase();
    if (!q) return source;
    return source.filter(u =>
      [u.name, u.phoneNumber, u.email, u.store?.name, u.storeName]
        .filter(Boolean)
        .some(v => String(v).toLowerCase().includes(q)),
    );
  }, [activeUsers, removedUsers, search, tab]);

  const hasMoreUsers = tab === 'active' ? activePage < activeTotalPages : removedPage < removedTotalPages;

  const handleLoadMore = async () => {
    if (!accessToken || loadingMore || !hasMoreUsers) return;
    try {
      setLoadingMore(true);
      if (tab === 'active') {
        const nextPage = activePage + 1;
        const res = effectiveStoreId
          ? await usersService.listByStore<any>(effectiveStoreId, { limit: 25, page: nextPage }, { accessToken })
          : await usersService.list<any>({ limit: 25, page: nextPage }, { accessToken });
        const rows = asList(res.data, ['users', 'items']);
        setActiveUsers(prev => [...prev, ...rows]);
        setActivePage(nextPage);
        setActiveTotalPages(Math.max(1, Number(res.data?.pagination?.totalPages ?? res.data?.totalPages ?? nextPage)));
      } else if (isAdmin) {
        const nextPage = removedPage + 1;
        const res = await usersService.listDeactivated<any>({ limit: 25, page: nextPage }, { accessToken });
        const allRemoved = asList(res.data, ['users', 'items']);
        const filtered = effectiveStoreId
          ? allRemoved.filter((u: any) => String(u.storeId ?? u.store?.id) === effectiveStoreId)
          : allRemoved;
        setRemovedUsers(prev => [...prev, ...filtered]);
        setRemovedPage(nextPage);
        setRemovedTotalPages(Math.max(1, Number(res.data?.pagination?.totalPages ?? res.data?.totalPages ?? nextPage)));
      }
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to load more staff.' });
    } finally {
      setLoadingMore(false);
    }
  };

  const handleRestore = async (userId: string | number) => {
    if (!accessToken || role === 'EMPLOYEE') return;
    try {
      await usersService.reactivate(userId, { accessToken });
      notifySuccess('Staff member restored');
      void load(true);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to restore staff member.' });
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
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Top bar */}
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
                {storeTitle || 'All stores'} · {activeUsers.length} {activeUsers.length === 1 ? 'person' : 'people'}
              </Text>
              <Text className={`text-[28px] font-extrabold leading-8 ${M.ink}`}>Staff</Text>
            </View>
          </View>
          {(isAdmin || isManager) && (
            <M.MoreCircleButton
              accessibilityLabel="Add staff"
              icon="plus"
              iconColor="#5B4BFF"
              isDark={isDark}
              onPress={() =>
                router.push(
                  (effectiveStoreId
                    ? `/(tabs)/users/AddUser?storeId=${effectiveStoreId}`
                    : '/(tabs)/users/AddUser') as any,
                )
              }
            />
          )}
        </View>

        {/* Search */}
        <View style={M.soft} className="mb-4 h-12 flex-row items-center rounded-full bg-white px-4 dark:bg-gray-900">
          <Feather name="search" size={18} color="#9A96AE" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search name or mobile"
            placeholderTextColor="#9A96AE"
            style={{ minWidth: 0 }}
            className={`ml-2.5 flex-1 text-[14px] font-medium ${M.ink}`}
          />
          {!!search && (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Feather name="x" size={16} color="#9A96AE" />
            </Pressable>
          )}
        </View>

        {/* Pill tabs */}
        <View className="mb-5 flex-row justify-between">
          <Pressable
            onPress={() => setTab('active')}
            style={tab === 'active' ? undefined : M.soft}
            className={`h-11 w-[48.5%] flex-row items-center justify-center rounded-full ${
              tab === 'active' ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
            }`}
          >
            <Text className={`text-[14px] font-bold ${tab === 'active' ? 'text-white' : M.ink}`}>
              Active <Text className={tab === 'active' ? 'text-white/80' : 'text-[#5B4BFF]'}>{activeUsers.length}</Text>
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('removed')}
            style={tab === 'removed' ? undefined : M.soft}
            className={`h-11 w-[48.5%] flex-row items-center justify-center rounded-full ${
              tab === 'removed' ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
            }`}
          >
            <Text className={`text-[14px] font-bold ${tab === 'removed' ? 'text-white' : M.ink}`}>
              Removed{' '}
              <Text className={tab === 'removed' ? 'text-white/80' : 'text-[#5B4BFF]'}>{removedUsers.length}</Text>
            </Text>
          </Pressable>
        </View>

        {/* Grouped list card */}
        {loading && !visibleList.length ? (
          <ListSkeleton rows={4} showSearch={false} />
        ) : errorMessage && !visibleList.length ? (
          <EmptyStateCard
            actionLabel="Retry"
            description={errorMessage}
            icon="alert-circle"
            iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
            iconColor="#D93025"
            onAction={() => void load(false)}
            title="Could not load staff"
          />
        ) : visibleList.length === 0 ? (
          <View style={M.soft} className="items-center rounded-[24px] bg-white p-8 dark:bg-gray-900">
            <Feather name="users" size={28} color="#9A96AE" />
            <Text className={`mt-3 text-[15px] font-bold ${M.ink}`}>
              {tab === 'active' ? 'No staff found' : 'No removed staff'}
            </Text>
            <Text className={`mt-1 text-center text-[12px] ${M.muted}`}>
              {tab === 'active' ? 'Try another search or tap + to add team members.' : 'Removed accounts appear here.'}
            </Text>
          </View>
        ) : (
          <View style={M.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            {visibleList.map((u, idx) => {
              const uid = String(u.id);
              const billsToday = todayBillsByUser[uid] || 0;
              const storeLabel = u.store?.name || u.storeName || storeTitle || 'Unassigned';
              const subtitle = [
                roleLabel(u.role),
                storeLabel,
                billsToday > 0 ? `${billsToday} ${billsToday === 1 ? 'bill' : 'bills'} today` : null,
              ]
                .filter(Boolean)
                .join(' · ');

              const hasPhoto = typeof u.profilePicture === 'string' && u.profilePicture.startsWith('http');

              return (
                <Pressable
                  key={uid}
                  onPress={() => router.push(`/(tabs)/users/UserProfile?id=${uid}`)}
                  className={`flex-row items-center px-4 py-3.5 ${
                    idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                  }`}
                >
                  {hasPhoto ? (
                    <AppImage
                      containerClassName="mr-3.5 h-11 w-11 rounded-full"
                      resizeMode="cover"
                      uri={u.profilePicture}
                    />
                  ) : (
                    <View className="mr-3.5 h-11 w-11 items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50">
                      <Text className="text-[14px] font-extrabold text-[#5B4BFF]">{M.initials(u.name || 'S')}</Text>
                    </View>
                  )}

                  <View className="mr-2 min-w-0 flex-1">
                    <Text numberOfLines={1} className={`text-[15px] font-extrabold ${M.ink}`}>
                      {u.name}
                    </Text>
                    <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${M.muted}`}>
                      {subtitle}
                    </Text>
                  </View>

                  {tab === 'removed' && (isAdmin || isManager) ? (
                    <Pressable
                      onPress={e => {
                        e.stopPropagation?.();
                        void handleRestore(uid);
                      }}
                      className="mr-2 rounded-full bg-[#E8F8EE] px-3 py-1.5"
                    >
                      <Text className="text-[12px] font-bold text-[#15803D]">Restore</Text>
                    </Pressable>
                  ) : u.role === 'STORE_MANAGER' ? (
                    <View className="mr-2 rounded-full bg-[#EEECFF] px-3 py-1 dark:bg-violet-950/60">
                      <Text className="text-[11px] font-bold text-[#5B4BFF]">Manager</Text>
                    </View>
                  ) : u.role === 'ADMIN' ? (
                    <View className="mr-2 rounded-full bg-[#FDF3E3] px-3 py-1">
                      <Text className="text-[11px] font-bold text-[#B45309]">Owner</Text>
                    </View>
                  ) : null}

                  <Feather name="chevron-right" size={16} color="#C3C0D0" />
                </Pressable>
              );
            })}
            {hasMoreUsers && (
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
      </ScrollView>
    </SafeAreaView>
  );
}
