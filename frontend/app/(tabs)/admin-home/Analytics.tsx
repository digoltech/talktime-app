import { useColorScheme } from 'nativewind';
import { useCallback, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import salesService from '@/services/sales.service';
import { CardSkeleton } from '@/components/feedback/CardSkeleton';

const RANGES = [
  { days: 1, label: 'Today' },
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 365, label: 'Year' },
] as const;

const dayIso = (ago: number) => {
  const d = new Date();
  d.setDate(d.getDate() - ago);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const asArray = (raw: any, keys: string[]): any[] => {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'object') return [];
  for (const key of keys) {
    if (Array.isArray(raw[key])) return raw[key];
  }
  if (raw.data && typeof raw.data === 'object') {
    if (Array.isArray(raw.data)) return raw.data;
    for (const key of [...keys, 'items']) {
      if (Array.isArray(raw.data[key])) return raw.data[key];
    }
  }
  return [];
};

export default function ReportsScreen() {
  const router = useRouter();
  const { storeId: routeStoreId } = useLocalSearchParams<{ storeId?: string }>();
  const { accessToken, role, storeId: authStoreId } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [days, setDays] = useState(7);
  const [selectedStore, setSelectedStore] = useState<string>(
    routeStoreId ? String(routeStoreId) : role === 'ADMIN' ? 'ALL' : String(authStoreId || 'ALL'),
  );
  const [loading, setLoading] = useState(true);
  const [stores, setStores] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);
  const [oldPhones, setOldPhones] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!accessToken) return;
      let active = true;
      setLoading(true);
      Promise.allSettled([
        salesService.get<any>('/stores', { params: { limit: 50 } }, { accessToken }),
        salesService.get<any>(
          '/sales',
          { params: { endDate: dayIso(0), limit: 100, page: 1, startDate: dayIso(days - 1) } },
          { accessToken },
        ),
        salesService.get<any>(
          '/oldPhones',
          { params: { limit: 100, page: 1, purchaseStatus: 'APPROVED' } },
          { accessToken },
        ),
        salesService.get<any>('/leads', { params: { limit: 100, page: 1 } }, { accessToken }),
      ])
        .then(([stRes, saRes, opRes, ldRes]) => {
          if (!active) return;
          setStores(stRes.status === 'fulfilled' ? asArray(stRes.value.data, ['stores', 'items']) : []);
          setSales(saRes.status === 'fulfilled' ? asArray(saRes.value.data, ['sales', 'items']) : []);
          setOldPhones(opRes.status === 'fulfilled' ? asArray(opRes.value.data, ['oldPhones', 'items']) : []);
          setLeads(ldRes.status === 'fulfilled' ? asArray(ldRes.value.data, ['leads', 'items']) : []);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [accessToken, days]),
  );

  const filteredSales = useMemo(() => {
    if (selectedStore === 'ALL') return sales;
    return sales.filter(s => String(s.store?.id ?? s.storeId) === selectedStore);
  }, [sales, selectedStore]);

  const filteredOld = useMemo(() => {
    if (selectedStore === 'ALL') return oldPhones;
    return oldPhones.filter(p => String(p.store?.id ?? p.storeId) === selectedStore);
  }, [oldPhones, selectedStore]);

  const filteredLeads = useMemo(() => {
    if (selectedStore === 'ALL') return leads;
    return leads.filter(l => {
      const leadStoreId = l.store?.id ?? l.storeId;
      return leadStoreId == null || String(leadStoreId) === selectedStore;
    });
  }, [leads, selectedStore]);

  const totalSales = useMemo(
    () => filteredSales.reduce((sum, s) => sum + Number(s.totalPrice || 0), 0),
    [filteredSales],
  );
  const avgBill = filteredSales.length > 0 ? Math.round(totalSales / filteredSales.length) : 0;
  const oldPaid = useMemo(
    () => filteredOld.reduce((sum, p) => sum + Number(p.finalPurchasePrice || 0), 0),
    [filteredOld],
  );
  const wonLeads = useMemo(
    () => filteredLeads.filter(l => String(l.pipelineStage || l.status).toUpperCase() === 'WON').length,
    [filteredLeads],
  );
  const winRate = filteredLeads.length > 0 ? Math.round((wonLeads / filteredLeads.length) * 100) : 0;

  const bars = useMemo(() => {
    const out: { label: string; total: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayKey = d.toDateString();
      const total = filteredSales
        .filter(s => new Date(s.saleDate || s.createdAt).toDateString() === dayKey)
        .reduce((sum, s) => sum + Number(s.totalPrice || 0), 0);
      out.push({ label: d.toLocaleDateString('en-US', { weekday: 'short' }), total });
    }
    return out;
  }, [filteredSales]);
  const maxBar = Math.max(...bars.map(b => b.total), 1);

  const topBrands = useMemo(() => {
    const map = new Map<string, { brand: string; count: number; total: number }>();
    for (const s of filteredSales) {
      const b = String(s.newPhone?.brand || s.oldPhone?.brand || 'Other').trim();
      const prev = map.get(b) ?? { brand: b, count: 0, total: 0 };
      prev.count += Number(s.quantity || 1);
      prev.total += Number(s.totalPrice || 0);
      map.set(b, prev);
    }
    return [...map.values()].sort((a, b) => b.total - a.total).slice(0, 5);
  }, [filteredSales]);

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <M.MoreHeader
        isDark={isDark}
        onBack={() => router.back()}
        right={
          <M.MoreCircleButton
            accessibilityLabel="Export reports"
            icon="download"
            iconColor="#5B4BFF"
            isDark={isDark}
            onPress={() => router.push('/(tabs)/settings/export-jobs')}
          />
        }
        title="Reports"
      />

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 32, paddingTop: 4 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Time range pills */}
        <View className="mb-3 flex-row justify-between">
          {RANGES.map(r => {
            const active = days === r.days;
            return (
              <Pressable
                key={r.days}
                onPress={() => setDays(r.days)}
                style={active ? undefined : M.soft}
                className={`h-10 w-[23.5%] items-center justify-center rounded-full ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                }`}
              >
                <Text className={`text-[13px] font-bold ${active ? 'text-white' : M.ink}`}>{r.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Store pills */}
        {role === 'ADMIN' && stores.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
            <M.MorePill active={selectedStore === 'ALL'} label="All stores" onPress={() => setSelectedStore('ALL')} />
            {stores.map(st => (
              <M.MorePill
                key={st.id}
                active={selectedStore === String(st.id)}
                label={st.name}
                onPress={() => setSelectedStore(String(st.id))}
              />
            ))}
          </ScrollView>
        )}

        {loading ? (
          <CardSkeleton cards={3} />
        ) : (
          <>
            {/* Sales hero card */}
            <View style={M.soft} className="mb-4 rounded-[26px] bg-white p-5 dark:bg-gray-900">
              <Text className={`text-[13px] font-semibold ${M.muted}`}>
                Sales · {RANGES.find(r => r.days === days)?.label}
              </Text>
              <Text className={`mt-1 text-[32px] font-extrabold ${M.ink}`}>{M.formatLakhs(totalSales)}</Text>
              <Text className="mt-0.5 text-[13px] font-bold text-[#15803D]">
                {filteredSales.length} {filteredSales.length === 1 ? 'bill' : 'bills'} recorded
              </Text>

              <View className="mt-5 flex-row items-end justify-between px-1">
                {bars.map((b, i) => (
                  <View key={`${b.label}-${i}`} className="items-center">
                    <View
                      className={`w-6 rounded-full ${
                        b.total > 0 && i === bars.length - 1
                          ? 'bg-[#5B4BFF]'
                          : b.total > 0
                            ? 'bg-[#9E94FF]'
                            : 'bg-[#E5E3EE] dark:bg-gray-800'
                      }`}
                      style={{ height: b.total > 0 ? Math.max(18, Math.round((b.total / maxBar) * 86)) : 8 }}
                    />
                    <Text className={`mt-2 text-[11px] font-semibold ${M.muted}`}>{b.label}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* 2x2 KPI Grid */}
            <View className="mb-3 flex-row justify-between">
              <View style={M.soft} className="w-[48.5%] rounded-[22px] bg-white p-4 dark:bg-gray-900">
                <Text className={`text-[13px] font-semibold ${M.muted}`}>Bills</Text>
                <Text className={`mt-1 text-[24px] font-extrabold ${M.ink}`}>{filteredSales.length}</Text>
                <Text className="mt-0.5 text-[12px] font-bold text-[#15803D]">Completed</Text>
              </View>
              <View style={M.soft} className="w-[48.5%] rounded-[22px] bg-white p-4 dark:bg-gray-900">
                <Text className={`text-[13px] font-semibold ${M.muted}`}>Avg. bill</Text>
                <Text className={`mt-1 text-[24px] font-extrabold ${M.ink}`}>{M.formatLakhs(avgBill)}</Text>
                <Text className={`mt-0.5 text-[12px] font-semibold ${M.muted}`}>Per sale</Text>
              </View>
            </View>

            <View className="mb-5 flex-row justify-between">
              <View style={M.soft} className="w-[48.5%] rounded-[22px] bg-white p-4 dark:bg-gray-900">
                <Text className={`text-[13px] font-semibold ${M.muted}`}>Old phones</Text>
                <Text className={`mt-1 text-[24px] font-extrabold ${M.ink}`}>{filteredOld.length}</Text>
                <Text className="mt-0.5 text-[12px] font-bold text-[#15803D]">{M.formatLakhs(oldPaid)} paid</Text>
              </View>
              <View style={M.soft} className="w-[48.5%] rounded-[22px] bg-white p-4 dark:bg-gray-900">
                <Text className={`text-[13px] font-semibold ${M.muted}`}>Leads won</Text>
                <Text className={`mt-1 text-[24px] font-extrabold ${M.ink}`}>{wonLeads}</Text>
                <Text className="mt-0.5 text-[12px] font-bold text-[#15803D]">{winRate}%</Text>
              </View>
            </View>

            {/* Top brands */}
            <Text className={`mb-2.5 text-[18px] font-extrabold ${M.ink}`}>Top brands</Text>
            <View style={M.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
              {topBrands.length === 0 ? (
                <Text className={`p-5 text-center text-[13px] ${M.muted}`}>No brand sales in this range.</Text>
              ) : (
                topBrands.map((b, idx) => (
                  <View
                    key={b.brand}
                    className={`flex-row items-center px-4 py-3.5 ${
                      idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                    }`}
                  >
                    <View className="mr-3 h-11 w-11 items-center justify-center rounded-2xl bg-[#F3F2F8] dark:bg-gray-800">
                      <Image
                        source={require('@/assets/images/phone-placeholder.png')}
                        style={{ height: 30, width: 24 }}
                        resizeMode="contain"
                      />
                    </View>
                    <View className="mr-2 min-w-0 flex-1">
                      <Text numberOfLines={1} className={`text-[15px] font-bold ${M.ink}`}>
                        {b.brand}
                      </Text>
                      <Text className={`mt-0.5 text-[12px] ${M.muted}`}>{b.count} sold</Text>
                    </View>
                    <Text className={`text-[15px] font-extrabold ${M.ink}`}>{M.formatLakhs(b.total)}</Text>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
