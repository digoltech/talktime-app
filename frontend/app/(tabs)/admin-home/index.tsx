import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import * as Kit from '@/components/home/HomeKit';
import { SearchBar } from '@/components/search/SearchBar';

const ranges = [
  { days: 1, label: 'Today' },
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 365, label: '12 months' },
];

export default function AdminHome() {
  const router = useRouter();
  const [days, setDays] = useState(1);
  const home = Kit.useHomeData(
    useCallback(
      (get: Kit.Get) => ({
        approvals: get('/discountRequests', { limit: 1, status: 'PENDING' }),
        oldApprovals: get('/oldPhones', { limit: 20, page: 1, purchaseStatus: 'PENDING' }).then(async res => {
          const rows: any[] = res?.oldPhones ?? [];
          const fullRows = await Promise.all(
            rows.map(p =>
              get(`/oldPhones/${p.id}`)
                .then(d => d?.oldPhone ?? p)
                .catch(() => p),
            ),
          );
          return { ...res, oldPhones: fullRows };
        }),
        phones: Kit.getAll(get, '/newPhones', 'newPhones'),
        // Current period and the one before it, for the % change
        sales: Kit.getAll(get, '/sales', 'sales', {
          endDate: Kit.iso(new Date()),
          startDate: Kit.iso(Kit.daysAgo(days * 2 - 1)),
        }),
        stores: get('/stores', { limit: 100 }),
      }),
      [days],
    ),
  );
  const { approvals, oldApprovals, phones, sales, stores } = home.data;
  const oldWaitingCount = (oldApprovals?.oldPhones ?? []).filter(
    (p: any) => !(Number(p.pricingMin || 0) > 0 || Number(p.pricingMax || 0) > 0),
  ).length;
  const totalApprovalCount = Number(approvals?.total ?? 0) + oldWaitingCount;

  const from = Kit.daysAgo(days - 1);
  const all: any[] = sales?.items ?? [];
  const current = all.filter(s => new Date(s.createdAt) >= from);
  const previous = all.filter(s => new Date(s.createdAt) < from);
  const change = (now: any[], before: any[]) => {
    const base = Kit.sum(before);
    if (!base || sales?.partial) return '';
    const pct = Math.round(((Kit.sum(now) - base) / base) * 100);
    return `${pct >= 0 ? '+' : ''}${pct}%`;
  };
  const stock: any[] = phones?.items ?? [];
  const units = stock.reduce((t, p) => t + Number(p.totalStock || 0), 0);
  const value = stock.reduce((t, p) => t + Number(p.totalStock || 0) * Number(p.basePrice || 0), 0);

  return (
    <Kit.HomeScreen {...home} subtitle="All stores">
      <SearchBar onPress={() => router.push('/(tabs)/search' as any)} />
      <Kit.Card className="p-5">
        <View className="flex-row justify-between">
          <Text className={`text-sm font-semibold ${Kit.muted}`}>
            All stores · {ranges.find(r => r.days === days)?.label}
          </Text>
          <Text className="text-xs font-bold text-[#1E8E4A]">{change(current, previous)}</Text>
        </View>
        <Text className={`text-[32px] font-extrabold ${Kit.ink}`}>{sales ? Kit.rupees(Kit.sum(current)) : '—'}</Text>
        <Text className={`text-[13px] font-bold ${Kit.ink}`}>{sales ? `${current.length} bills` : ''}</Text>
        {sales?.partial && <Text className="text-xs text-[#B86E00]">Too many bills: total is incomplete</Text>}
      </Kit.Card>

      <View className="flex-row justify-between mt-4">
        {ranges.map(r => (
          <Pressable
            key={r.days}
            onPress={() => setDays(r.days)}
            className={`w-[23.5%] h-10 rounded-full items-center justify-center ${days === r.days ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'}`}
          >
            <Text className={`text-[13px] font-bold ${days === r.days ? 'text-white' : Kit.ink}`}>{r.label}</Text>
          </Pressable>
        ))}
      </View>

      <Kit.Heading title="Stores" action="Manage" onPress={() => router.push('/(tabs)/stores')} />
      <Kit.Card>
        {(stores?.data ?? []).map((store: any) => {
          const mine = (s: any) => String(s.store?.id) === String(store.id);
          const list = current.filter(mine);
          const pct = change(list, previous.filter(mine));
          return (
            <Kit.Row
              key={store.id}
              icon="storefront-outline"
              title={store.name}
              sub={`${store.city ?? ''} · ${list.length} bills${pct ? ` · ${pct}` : ''}`}
              right={Kit.rupees(Kit.sum(list))}
              onPress={() => router.push({ params: { id: store.id }, pathname: '/(tabs)/stores/StoreProfile' })}
            />
          );
        })}
      </Kit.Card>

      <View className="flex-row justify-between my-4">
        <Kit.Stat
          label="Waiting approval"
          value={approvals || oldApprovals ? `${totalApprovalCount}` : '—'}
          note={
            oldWaitingCount > 0 ? `${approvals?.total ?? 0} discounts · ${oldWaitingCount} old phones` : 'Discounts'
          }
          warn
        />
        <Kit.Stat
          label="Stock value"
          value={phones ? `₹${(value / 10000000).toFixed(2)} Cr` : '—'}
          note={phones ? `${units}${phones.partial ? '+' : ''} new phones` : ''}
        />
      </View>
      <Kit.Card>
        <Kit.Row
          icon="bar-chart-outline"
          title="Reports"
          sub="Sales, staff, brands"
          onPress={() => router.push('/(tabs)/admin-home/Analytics')}
        />
        <Kit.Row
          icon="clipboard-outline"
          color="#B86E00"
          title="Tasks"
          sub="Open and late tasks"
          onPress={() => router.push('/(tabs)/admin-home/Tasks')}
        />
      </Kit.Card>
    </Kit.HomeScreen>
  );
}
