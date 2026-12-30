import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifyInfo } from '@/lib/toast';
import { mapApiError } from '@/lib/errors/mapApiError';
import * as OP from '@/components/oldPhone/oldPhoneKit';
import oldPhoneService from '@/services/oldPhone.service';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';

type FilterTab = 'bought' | 'ready' | 'waiting';

export default function OldPhonesIndex() {
  const router = useRouter();
  const { accessToken, role, storeId } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [tab, setTab] = useState<FilterTab>('waiting');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(
    async (targetPage = 1, append = false) => {
      if (!accessToken) return;
      try {
        if (append) setLoadingMore(true);
        else setLoading(true);
        setErrorMessage(null);
        const store = role === 'ADMIN' ? undefined : (storeId ?? undefined);
        const res = await oldPhoneService.list<any>({ limit: 25, page: targetPage, storeId: store }, { accessToken });
        const rawList: any[] = res.data?.oldPhones ?? res.data?.data ?? [];
        const nextTotalPages = Math.max(1, Number(res.data?.totalPages ?? 1));
        setPage(targetPage);
        setTotalPages(nextTotalPages);
        setItems(prev => (append ? [...prev, ...rawList] : Array.isArray(rawList) ? rawList : []));
      } catch (error) {
        setErrorMessage(mapApiError(error, { action: 'Load old phones' }).message);
        notifyError(error, { fallbackMessage: 'Failed to load old phones.' });
        if (!append) setItems([]);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [accessToken, role, storeId],
  );

  useFocusEffect(
    useCallback(() => {
      void load(1, false);
    }, [load]),
  );

  const searched = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(p =>
      [p.brand, p.model, p.imei, p.storage, p.color, p.customer?.name, p.addedBy?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [items, search]);

  const counts = useMemo(() => {
    let waiting = 0;
    let ready = 0;
    let bought = 0;
    for (const p of searched) {
      const s = OP.getOldPhoneStatus(p).key;
      if (s === 'waiting') waiting += 1;
      else if (s === 'ready') ready += 1;
      else if (s === 'bought') bought += 1;
    }
    return { bought, ready, waiting };
  }, [searched]);

  const filtered = useMemo(() => searched.filter(p => OP.getOldPhoneStatus(p).key === tab), [searched, tab]);

  const monthStats = useMemo(() => {
    const now = new Date();
    const boughtItems = items.filter(p => OP.getOldPhoneStatus(p).key === 'bought');
    const thisMonth = boughtItems.filter(p => {
      const d = new Date(p.purchasedAt || p.updatedAt || p.createdAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const monthTotal = thisMonth.reduce((sum, p) => sum + Number(p.finalPurchasePrice || 0), 0);
    const allBoughtTotal = boughtItems.reduce((sum, p) => sum + Number(p.finalPurchasePrice || 0), 0);
    const avg = boughtItems.length > 0 ? Math.round(allBoughtTotal / boughtItems.length) : 0;
    return { avg, monthCount: thisMonth.length, monthTotal };
  }, [items]);

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 110 }} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View className="mb-3 flex-row items-center justify-between">
          <View>
            <Text className={`text-[13px] font-semibold ${OP.muted}`}>Buy from customers</Text>
            <Text className={`text-[28px] font-extrabold ${OP.ink}`}>Old phones</Text>
          </View>
          <OP.OldPhoneCircleButton
            accessibilityLabel="Buy old phone"
            icon="plus"
            iconColor="#5B4BFF"
            isDark={isDark}
            onPress={() => router.push('/(tabs)/oldPhone/AddOldPhone')}
          />
        </View>

        {/* Search bar */}
        <View
          style={OP.soft}
          className="mb-3 h-12 flex-row items-center rounded-full bg-white pl-4 pr-1.5 dark:bg-gray-900"
        >
          <Feather name="search" size={18} color="#6B6780" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search IMEI or model"
            placeholderTextColor="#8A869E"
            style={{ minWidth: 0 }}
            className={`ml-3 flex-1 text-[15px] ${OP.ink}`}
          />
          <Pressable
            accessibilityLabel="Scan IMEI"
            onPress={() => notifyInfo('IMEI scanner coming soon.')}
            className="h-9 w-9 items-center justify-center rounded-full bg-[#5B4BFF]"
          >
            <Feather name="maximize" size={17} color="#FFFFFF" />
          </Pressable>
        </View>

        {/* Filter pills */}
        <View className="mb-4 flex-row justify-between">
          {(
            [
              ['waiting', 'Waiting', counts.waiting],
              ['ready', 'Ready', counts.ready],
              ['bought', 'Bought', undefined],
            ] as const
          ).map(([key, label, count]) => {
            const active = tab === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setTab(key)}
                style={active ? undefined : OP.soft}
                className={`h-10 w-[31.8%] flex-row items-center justify-center rounded-full px-3 ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                }`}
              >
                <Text numberOfLines={1} className={`text-[14px] font-bold ${active ? 'text-white' : OP.ink}`}>
                  {label}
                </Text>
                {count !== undefined && (
                  <Text
                    numberOfLines={1}
                    className={`ml-1.5 text-[12px] font-bold ${active ? 'text-white/90' : 'text-[#5B4BFF]'}`}
                  >
                    {count}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>

        {/* Top 2 KPI cards */}
        <View className="mb-4 flex-row justify-between">
          <View style={OP.soft} className="w-[48.5%] rounded-[24px] bg-white p-4 dark:bg-gray-900">
            <Text className={`text-[13px] font-semibold ${OP.muted}`}>Bought this month</Text>
            <Text className={`mt-1 text-[24px] font-extrabold ${OP.ink}`}>{monthStats.monthCount}</Text>
            <Text className="mt-0.5 text-[12px] font-bold text-[#15803D]">
              {OP.formatLakhs(monthStats.monthTotal)} paid
            </Text>
          </View>
          <View style={OP.soft} className="w-[48.5%] rounded-[24px] bg-white p-4 dark:bg-gray-900">
            <Text className={`text-[13px] font-semibold ${OP.muted}`}>Avg. buy price</Text>
            <Text className={`mt-1 text-[24px] font-extrabold ${OP.ink}`}>{OP.rupees(monthStats.avg)}</Text>
          </View>
        </View>

        {/* List card */}
        {loading && !items.length ? (
          <ListSkeleton rows={4} showSearch={false} />
        ) : errorMessage && !items.length ? (
          <EmptyStateCard
            actionLabel="Retry"
            description={errorMessage}
            icon="alert-circle"
            iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
            iconColor="#D93025"
            onAction={() => void load()}
            title="Could not load old phones"
          />
        ) : filtered.length === 0 ? (
          <EmptyStateCard
            actionLabel={search ? 'Clear search' : undefined}
            description={
              search
                ? 'Try a different model or IMEI.'
                : `No ${tab === 'waiting' ? 'waiting' : tab === 'ready' ? 'price ready' : 'bought'} old phones yet.`
            }
            icon="repeat"
            onAction={search ? () => setSearch('') : undefined}
            title={`No ${tab === 'waiting' ? 'waiting' : tab === 'ready' ? 'price ready' : 'bought'} phones`}
          />
        ) : (
          <View style={OP.soft} className="overflow-hidden rounded-[26px] bg-white dark:bg-gray-900">
            {filtered.map((p, idx) => {
              const st = OP.getOldPhoneStatus(p);
              const title = [p.model || p.brand, p.storage].filter(Boolean).join(' · ');
              const staffName = p.addedBy?.name?.split(' ')[0] || 'Staff';
              const customerName = p.customer?.name?.split(' ')[0];
              const sub =
                st.key === 'bought'
                  ? `${customerName || staffName} · ${OP.rupees(p.finalPurchasePrice)} paid`
                  : st.key === 'ready'
                    ? `${staffName} · ${OP.rupees(p.pricingMin)} – ${OP.rupees(p.pricingMax)}`
                    : `${staffName} · ${customerName ? `from ${customerName}` : p.condition || 'Pending'}`;

              return (
                <Pressable
                  key={p.id}
                  onPress={() => router.push(`/(tabs)/oldPhone/OldPhoneProfile?id=${p.id}`)}
                  className={`flex-row items-center px-4 py-3.5 ${
                    idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                  }`}
                >
                  <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-[#F3F2F8] dark:bg-gray-800">
                    <Feather name="repeat" size={17} color="#5B4BFF" />
                  </View>
                  <View className="mr-2 min-w-0 flex-1">
                    <Text numberOfLines={1} className={`text-[15px] font-bold ${OP.ink}`}>
                      {title}
                    </Text>
                    <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${OP.muted}`}>
                      {sub}
                    </Text>
                  </View>
                  <OP.OldPhoneStatusPill label={st.label} showDot={st.showDot} tone={st.tone} />
                  <Feather name="chevron-right" size={16} color="#C3C0D0" style={{ marginLeft: 6 }} />
                </Pressable>
              );
            })}
            {page < totalPages && (
              <Pressable
                disabled={loadingMore}
                onPress={() => void load(page + 1, true)}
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
