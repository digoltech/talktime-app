import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import * as Kit from '@/components/home/HomeKit';
import { SearchBar } from '@/components/search/SearchBar';

export default function ManagerHome() {
  const router = useRouter();
  const home = Kit.useHomeData(
    useCallback(
      (get: Kit.Get) => ({
        approvals: get('/discountRequests', { limit: 3, status: 'PENDING' }),
        late: get('/followUps/overdue'),
        low: get('/newPhones/low-stock'),
        oldApprovals: get('/oldPhones', { limit: 10, page: 1, purchaseStatus: 'PENDING' }).then(async res => {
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
        sales: Kit.getAll(get, '/sales', 'sales', { endDate: Kit.iso(new Date()), startDate: Kit.iso(Kit.daysAgo(6)) }),
      }),
      [],
    ),
  );
  const { approvals, late, low, me, oldApprovals, sales } = home.data;

  const week = [6, 5, 4, 3, 2, 1, 0].map(ago =>
    (sales?.items ?? []).filter((s: any) => new Date(s.createdAt).toDateString() === Kit.daysAgo(ago).toDateString()),
  );
  const today = week[6];
  const max = Math.max(...week.map(Kit.sum), 1);
  const waiting = approvals?.discountRequests ?? [];
  const oldWaiting = (oldApprovals?.oldPhones ?? []).filter(
    (p: any) => !(Number(p.pricingMin || 0) > 0 || Number(p.pricingMax || 0) > 0),
  );
  const totalWaiting = Number(approvals?.total ?? waiting.length) + oldWaiting.length;
  const lateCount = late?.data?.followUps?.length;
  const team = Object.values(
    today.reduce((map: any, s: any) => {
      const id = s.employee?.id ?? 0;
      map[id] = { id, list: [...(map[id]?.list ?? []), s], name: s.employee?.name ?? 'Unknown' };
      return map;
    }, {}),
  ).sort((a: any, b: any) => Kit.sum(b.list) - Kit.sum(a.list)) as any[];
  const user = me?.data?.user ?? me?.data ?? me;

  return (
    <Kit.HomeScreen {...home} subtitle={`${user?.store?.name ?? 'My store'} · Manager`}>
      <SearchBar onPress={() => router.push('/(tabs)/search' as any)} />
      <Kit.Card className="p-5 flex-row items-end justify-between">
        <View className="flex-1">
          <Text className={`text-sm font-semibold ${Kit.muted}`}>Store sales today</Text>
          <Text className={`text-[32px] font-extrabold ${Kit.ink}`}>{sales ? Kit.rupees(Kit.sum(today)) : '—'}</Text>
          <Text className="text-[13px] font-semibold text-[#1E8E4A]">{sales ? `${today.length} bills` : ''}</Text>
        </View>
        <View className="flex-row items-end h-14">
          {week.map((list, i) => (
            <View
              key={i}
              className={`w-2 ml-1 rounded-full ${i === 6 ? 'bg-[#5B4BFF]' : 'bg-[#E7E5F0]'}`}
              style={{ height: Math.max(8, (Kit.sum(list) / max) * 56) }}
            />
          ))}
        </View>
      </Kit.Card>

      <Kit.Heading title="Approve now" action={approvals || oldApprovals ? `${totalWaiting} waiting` : ''} />
      <Kit.Card>
        {waiting.length === 0 && oldWaiting.length === 0 && (
          <Text className={`p-4 ${Kit.muted}`}>Nothing to approve.</Text>
        )}
        {oldWaiting.map((p: any) => (
          <Kit.Row
            key={`old-${p.id}`}
            icon="repeat-outline"
            title={`Old phone · ${p.brand} ${p.model}`}
            sub={`Needs pricing · from ${p.addedBy?.name ?? 'Staff'}`}
            onPress={() => router.push(`/(tabs)/oldPhone/OldPhoneProfile?id=${p.id}`)}
          />
        ))}
        {waiting.map((d: any) => (
          <Kit.Row
            key={d.id}
            icon="pricetag-outline"
            title={`Discount · ${Kit.rupees(d.originalPrice - d.requestedPrice)} off`}
            sub={`${d.employee?.name ?? ''} for ${d.customerName}`}
            onPress={() => router.push('/(tabs)/sales/discountRequest')}
          />
        ))}
      </Kit.Card>

      <Kit.Heading title="My team today" />
      <View className="flex-row justify-between mb-3">
        <Kit.Stat label="Follow-ups late" value={`${lateCount ?? '—'}`} note="Needs a push" warn />
        <Kit.Stat label="Low stock" value={low ? `${low.phones?.length ?? 0} items` : '—'} note="Order soon" warn />
      </View>
      <Kit.Card>
        {team.length === 0 && <Text className={`p-4 ${Kit.muted}`}>No bills yet today.</Text>}
        {team.map((p, i) => (
          <Kit.Row
            key={p.id}
            icon="person-outline"
            title={p.name}
            sub={`${p.list.length} bills · ${Kit.rupees(Kit.sum(p.list))}`}
            right={i === 0 ? 'Top' : ''}
          />
        ))}
      </Kit.Card>
    </Kit.HomeScreen>
  );
}
