import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';

import type { Customer } from '@/types/customer.types';

import { useAuth } from '@/context/AuthContext';
import * as Kit from '@/components/home/HomeKit';
import { notifyError, notifyInfo } from '@/lib/toast';
import * as C from '@/components/customers/customerKit';
import customersService from '@/services/crm/customers.service';
import followUpsService from '@/services/crm/followUps.service';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { scheduleAfterRender } from '@/utils/scheduleAfterRender';
import notificationsService from '@/services/crm/notifications.service';

type QuickFilter = 'all' | 'bought' | 'follow-up' | 'leads';

interface CustomerListRow extends Customer {
  leads?: { id: number; ownerId?: number | null; status?: string; brand?: string; model?: string }[];
}

interface SpendSummary {
  count: number;
  total: number;
  lastDate: string | null;
}

const FILTERS: { id: QuickFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'bought', label: 'Bought' },
  { id: 'leads', label: 'Leads' },
  { id: 'follow-up', label: 'Follow-up today' },
];

const HOT_LEAD_STATUSES = new Set(['HOT', 'INTERESTED', 'NEGOTIATION', 'NEW', 'PROPOSAL']);

const getCustomerBadge = (
  customer: CustomerListRow,
  spend: SpendSummary | undefined,
  followUpCustomerIds: Set<number>,
): { label: string; tone: C.CustomerBadgeTone } | null => {
  if (spend && spend.total > 0) return null;
  if (followUpCustomerIds.has(customer.id)) {
    return { label: 'Hold', tone: 'amber' };
  }
  const openLead = customer.leads?.find(lead => !['WON', 'LOST'].includes(String(lead.status || '').toUpperCase()));
  if (openLead) {
    const status = String(openLead.status || '').toUpperCase();
    if (HOT_LEAD_STATUSES.has(status)) {
      return { label: 'Hot', tone: 'red' };
    }
    return { label: 'Hold', tone: 'amber' };
  }
  if (customer.hasOpenLead) {
    return { label: 'Hot', tone: 'red' };
  }
  return null;
};

const getCustomerSubtitle = (
  customer: CustomerListRow,
  spend: SpendSummary | undefined,
  followUpCustomerIds: Set<number>,
) => {
  const masked = C.mask(customer.phoneNumber);
  const parts: string[] = [];
  if (masked) parts.push(masked);

  if (spend && spend.total > 0) {
    parts.push('Bought');
  } else if (followUpCustomerIds.has(customer.id)) {
    parts.push('Follow-up today');
  } else if (customer.hasOpenLead) {
    const openLead = customer.leads?.find(lead => !['WON', 'LOST'].includes(String(lead.status || '').toUpperCase()));
    parts.push('Lead');
    if (openLead?.brand || openLead?.model) {
      parts.push([openLead.brand, openLead.model].filter(Boolean).join(' '));
    } else if (customer.city) {
      parts.push(customer.city);
    }
  } else if (customer.hasWonLead) {
    parts.push('Bought');
    if (customer.city) parts.push(customer.city);
  } else if (customer.city) {
    parts.push(customer.city);
  } else if (customer.role === 'DEALER') {
    parts.push('Dealer');
  }

  return parts.join(' · ');
};

export function CustomersListScreen({ routeBase }: { routeBase: string }) {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [customers, setCustomers] = useState<CustomerListRow[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<QuickFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [spendByCustomer, setSpendByCustomer] = useState<Map<number, SpendSummary>>(new Map());
  const [followUpCustomerIds, setFollowUpCustomerIds] = useState<Set<number>>(new Set());
  const requestIdRef = useRef(0);

  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    onDebouncedChange: value => {
      setSearchQuery(value);
      setPage(1);
    },
  });

  const loadAuxData = useCallback(async () => {
    if (!accessToken) return;
    const get: Kit.Get = async (url, params) =>
      (await notificationsService.get<any>(url, { params }, { accessToken })).data;

    const [salesRes, followUpsRes] = await Promise.allSettled([
      Kit.getAll(get, '/sales', 'sales'),
      followUpsService.today<any>({ accessToken }),
    ]);

    if (salesRes.status === 'fulfilled') {
      const salesList = salesRes.value.items;
      const nextMap = new Map<number, SpendSummary>();
      salesList.forEach(sale => {
        const cid = Number(sale?.customer?.id ?? sale?.customerId);
        if (!cid || String(sale?.status || '').toUpperCase() === 'CANCELLED') return;
        const amount = Number(sale?.totalPrice || 0);
        const existing = nextMap.get(cid);
        const createdAt = sale?.createdAt ? String(sale.createdAt) : null;
        if (existing) {
          existing.count += 1;
          existing.total += amount;
          if (createdAt && (!existing.lastDate || createdAt > existing.lastDate)) {
            existing.lastDate = createdAt;
          }
        } else {
          nextMap.set(cid, { count: 1, lastDate: createdAt, total: amount });
        }
      });
      setSpendByCustomer(nextMap);
    }

    if (followUpsRes.status === 'fulfilled') {
      const rawData = followUpsRes.value?.data?.data;
      const rows = (
        Array.isArray(rawData)
          ? rawData
          : Array.isArray(rawData?.followUps)
            ? rawData.followUps
            : Array.isArray(followUpsRes.value?.data?.followUps)
              ? followUpsRes.value.data.followUps
              : []
      ) as any[];
      const ids = new Set<number>();
      rows.forEach(item => {
        const cid = Number(item?.customerId ?? item?.customer?.id ?? item?.lead?.customerId);
        if (cid) ids.add(cid);
      });
      setFollowUpCustomerIds(ids);
    }
  }, [accessToken]);

  const fetchCustomers = useCallback(
    async ({ append = false, targetPage = 1 }: { append?: boolean; targetPage?: number } = {}) => {
      if (!accessToken) return;
      const reqId = ++requestIdRef.current;
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const params: Record<string, unknown> = {
          limit: activeFilter === 'follow-up' ? 100 : 20,
          page: targetPage,
        };
        if (searchQuery.trim()) {
          params.search = searchQuery.trim();
        }
        if (activeFilter === 'leads') {
          params.hasOpenLead = 'true';
        } else if (activeFilter === 'bought') {
          params.hasWonLead = 'true';
        }

        const res = await customersService.list<any>(params, { accessToken });
        if (reqId !== requestIdRef.current) return;

        const rows = (res.data?.data ?? []) as CustomerListRow[];
        const pagination = res.data?.pagination;
        setCustomers(prev => (append ? [...prev, ...rows] : rows));
        setTotalPages(Number(pagination?.totalPages ?? 1));
        setTotalCount(Number(pagination?.total ?? rows.length));
        setPage(targetPage);
      } catch (error: any) {
        if (reqId !== requestIdRef.current) return;
        if (error?.response?.status === 404) {
          setCustomers([]);
          setTotalCount(0);
          setTotalPages(1);
        } else {
          setErrorMessage('Could not load customers. Pull to retry.');
          notifyError(error, { title: 'Failed to load customers' });
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
          setLoadingMore(false);
        }
      }
    },
    [accessToken, activeFilter, searchQuery],
  );

  useEffect(() => {
    return scheduleAfterRender(() => {
      if (accessToken) {
        void fetchCustomers({ append: false, targetPage: 1 });
      }
    });
  }, [accessToken, fetchCustomers]);

  useEffect(() => {
    return scheduleAfterRender(() => {
      if (accessToken) {
        void loadAuxData();
      }
    });
  }, [accessToken, loadAuxData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void Promise.all([fetchCustomers({ append: false, targetPage: 1 }), loadAuxData()]);
  }, [fetchCustomers, loadAuxData]);

  const visibleCustomers = useMemo(() => {
    if (activeFilter === 'follow-up') {
      return customers.filter(item => followUpCustomerIds.has(item.id));
    }
    if (activeFilter === 'bought') {
      return customers.filter(item => {
        const spend = spendByCustomer.get(item.id);
        return Boolean(item.hasWonLead || (spend && spend.total > 0));
      });
    }
    return customers;
  }, [activeFilter, customers, followUpCustomerIds, spendByCustomer]);

  const displayCount = activeFilter === 'follow-up' ? visibleCustomers.length : totalCount;

  const onSearchChange = (text: string) => {
    if (!text) {
      resetSearch();
      setSearchQuery('');
      return;
    }
    handleSearchInput(text);
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView
        contentContainerStyle={{ paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#5B4BFF" />}
      >
        {/* Header */}
        <View className="flex-row items-end justify-between px-4 pb-3 pt-3">
          <View className="flex-1 pr-3">
            <Text className={`text-[13px] font-medium ${C.muted}`}>
              {displayCount.toLocaleString('en-IN')} {displayCount === 1 ? 'person' : 'people'}
            </Text>
            <Text className={`mt-0.5 text-[30px] font-extrabold leading-[34px] tracking-tight ${C.ink}`}>
              Customers
            </Text>
          </View>
          <C.CustomerCircleButton
            color="#5B4BFF"
            icon="plus"
            isDark={isDark}
            label="Add customer"
            onPress={() => router.push(`${routeBase}/AddCustomer` as any)}
          />
        </View>

        {/* Pill Search Bar */}
        <View
          style={C.soft}
          className="mx-4 mb-3.5 h-[50px] flex-row items-center rounded-full bg-white px-4 dark:bg-gray-900"
        >
          <Feather name="search" size={18} color={isDark ? '#9CA3AF' : '#6B6780'} />
          <TextInput
            value={searchInput}
            onChangeText={onSearchChange}
            placeholder="Search name or mobile"
            placeholderTextColor={isDark ? '#9CA3AF' : '#6B6780'}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            className={`ml-2.5 flex-1 text-[15px] ${C.ink}`}
          />
          {searchInput.length > 0 ? (
            <Pressable
              accessibilityLabel="Clear search"
              onPress={() => onSearchChange('')}
              className="ml-1 h-8 w-8 items-center justify-center rounded-full"
            >
              <Feather name="x" size={16} color={isDark ? '#9CA3AF' : '#6B6780'} />
            </Pressable>
          ) : (
            <Pressable
              accessibilityLabel="Voice search"
              onPress={() => notifyInfo('Voice search', 'Voice input is coming soon.')}
              className="ml-1 h-8 w-8 items-center justify-center rounded-full"
            >
              <Feather name="mic" size={18} color="#5B4BFF" />
            </Pressable>
          )}
        </View>

        {/* Horizontal Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 16, paddingHorizontal: 16 }}
        >
          {FILTERS.map(filter => (
            <C.CustomerFilterChip
              key={filter.id}
              active={activeFilter === filter.id}
              label={filter.label}
              onPress={() => setActiveFilter(filter.id)}
            />
          ))}
        </ScrollView>

        {/* Customer List Card */}
        {loading && !refreshing ? (
          <View
            style={C.soft}
            className="mx-4 items-center justify-center rounded-[24px] bg-white py-14 dark:bg-gray-900"
          >
            <ActivityIndicator size="small" color="#5B4BFF" />
            <Text className={`mt-3 text-[13px] ${C.muted}`}>Loading customers...</Text>
          </View>
        ) : errorMessage ? (
          <View
            style={C.soft}
            className="mx-4 items-center justify-center rounded-[24px] bg-white px-6 py-12 dark:bg-gray-900"
          >
            <Text className={`text-center text-[14px] ${C.muted}`}>{errorMessage}</Text>
            <Pressable
              onPress={() => void fetchCustomers({ append: false, targetPage: 1 })}
              className="mt-4 h-10 items-center justify-center rounded-full bg-[#5B4BFF] px-5"
            >
              <Text className="text-[13px] font-bold text-white">Retry</Text>
            </Pressable>
          </View>
        ) : visibleCustomers.length === 0 ? (
          <View
            style={C.soft}
            className="mx-4 items-center justify-center rounded-[24px] bg-white px-6 py-14 dark:bg-gray-900"
          >
            <View className="mb-3 h-12 w-12 items-center justify-center rounded-full bg-[#ECE9FF] dark:bg-violet-950/60">
              <Feather name="users" size={20} color="#5B4BFF" />
            </View>
            <Text className={`text-[15px] font-bold ${C.ink}`}>No customers found</Text>
            <Text className={`mt-1 text-center text-[13px] ${C.muted}`}>
              {searchQuery ? 'Try a different name or mobile number.' : 'Tap + to add your first customer.'}
            </Text>
          </View>
        ) : (
          <View style={C.soft} className="mx-4 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            {visibleCustomers.map((item, index) => {
              const spend = spendByCustomer.get(item.id);
              const badge = getCustomerBadge(item, spend, followUpCustomerIds);
              const subtitle = getCustomerSubtitle(item, spend, followUpCustomerIds);
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => router.push(`${routeBase}/CustomerProfile?id=${item.id}` as any)}
                  className={`flex-row items-center px-4 py-3.5 active:bg-[#F7F6FC] dark:active:bg-gray-800 ${
                    index > 0 ? C.line : ''
                  }`}
                >
                  <C.CustomerAvatar name={item.name} size="sm" />
                  <View className="ml-3 mr-2 flex-1">
                    <Text numberOfLines={1} className={`text-[15px] font-bold ${C.ink}`}>
                      {item.name || 'Unnamed customer'}
                    </Text>
                    <Text numberOfLines={1} className={`mt-0.5 text-[13px] ${C.muted}`}>
                      {subtitle || 'Customer'}
                    </Text>
                  </View>
                  <View className="flex-row items-center">
                    {spend && spend.total > 0 ? (
                      <Text className={`text-[15px] font-extrabold ${C.ink}`}>{C.rupees(spend.total)}</Text>
                    ) : badge ? (
                      <C.CustomerStatusBadge label={badge.label} tone={badge.tone} />
                    ) : null}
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

        {/* Load more */}
        {!loading && activeFilter !== 'follow-up' && page < totalPages && (
          <Pressable
            disabled={loadingMore}
            onPress={() => void fetchCustomers({ append: true, targetPage: page + 1 })}
            style={C.soft}
            className="mx-4 mt-4 h-11 items-center justify-center rounded-full bg-white dark:bg-gray-900"
          >
            {loadingMore ? (
              <ActivityIndicator size="small" color="#5B4BFF" />
            ) : (
              <Text className="text-[14px] font-bold text-[#5B4BFF]">Load more customers</Text>
            )}
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
