import { useCallback, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { SearchBar, softShadow } from '@/components/search/SearchBar';
import notificationsService from '@/services/crm/notifications.service';

const day = (ago: number) => {
  const d = new Date();
  d.setDate(d.getDate() - ago);
  return d;
};
const key = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const rupees = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const card = 'bg-white dark:bg-gray-900 rounded-3xl';
const ink = 'text-[#15121F] dark:text-white';
const muted = 'text-[#6B6780] dark:text-gray-400';

const actions = [
  { icon: 'add', label: 'New bill', route: '/(tabs)/sales/add' },
  { icon: 'cube-outline', label: 'Stock', route: '/(tabs)/newPhone' },
  { icon: 'swap-horizontal', label: 'Old phone', route: '/(tabs)/oldPhone' },
  { icon: 'person-outline', label: 'Customer', route: '/(tabs)/customers/AddCustomer' },
] as const;

export default function EmployeeHome() {
  const router = useRouter();
  const { accessToken, userId } = useAuth();
  const [data, setData] = useState<any>({});
  const [refreshing, setRefreshing] = useState(false);

  // Each call settles on its own, so one failure does not blank the screen
  const load = useCallback(async () => {
    const get = async (url: string, params?: Record<string, unknown>) =>
      (await notificationsService.get<any>(url, { params }, { accessToken })).data;
    const [me, sales, unread, calls, discounts, oldPhonesRes] = await Promise.allSettled([
      get('/users/me'),
      get('/sales', { endDate: iso(day(0)), limit: 100, startDate: iso(day(6)) }),
      get('/notifications/unread-count'),
      get('/followUps/today'),
      get('/discountRequests', { employeeId: userId, limit: 2, status: 'APPROVED' }),
      get('/oldPhones', { limit: 10, page: 1, purchaseStatus: 'PENDING' }).then(async res => {
        const rows: any[] = res?.oldPhones ?? [];
        const fullRows = await Promise.all(
          rows.map(p =>
            get(`/oldPhones/${p.id}`)
              .then(d => d?.oldPhone ?? p)
              .catch(() => p),
          ),
        );
        return fullRows.filter((p: any) => Number(p.pricingMin || 0) > 0 || Number(p.pricingMax || 0) > 0);
      }),
    ]);
    const value = (r: PromiseSettledResult<any>) => (r.status === 'fulfilled' ? r.value : undefined);
    const u = value(me);
    const n = value(unread);
    setData({
      calls: value(calls)?.data?.followUps?.length,
      discounts: value(discounts)?.discountRequests ?? [],
      failed: [me, sales, unread, calls, discounts, oldPhonesRes].some(r => r.status === 'rejected'),
      me: u?.data?.user ?? u?.data ?? u?.user ?? u,
      oldPhonesReady: value(oldPhonesRes) ?? [],
      sales: value(sales)?.sales,
      unread: Number(n?.data?.unreadCount ?? n?.data?.count ?? n?.unreadCount ?? n?.count ?? 0),
    });
  }, [accessToken, userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const week = [6, 5, 4, 3, 2, 1, 0].map(ago => {
    const list = (data.sales ?? []).filter((s: any) => key(new Date(s.saleDate ?? s.createdAt)) === key(day(ago)));
    return { count: list.length, total: list.reduce((t: number, s: any) => t + Number(s.totalPrice || 0), 0) };
  });
  const today = week[6];
  const yesterday = week[5].total;
  const change = yesterday ? Math.round(((today.total - yesterday) / yesterday) * 100) : null;
  const max = Math.max(...week.map(d => d.total), 1);

  const needs = [
    ...(data.oldPhonesReady ?? []).map((p: any) => ({
      color: '#1E8E4A',
      icon: 'repeat-outline',
      route: `/(tabs)/oldPhone/OldPhoneProfile?id=${p.id}`,
      sub: `${p.brand} ${p.model} · ${rupees(p.pricingMin)} – ${rupees(p.pricingMax)}`,
      title: 'Old phone price ready',
    })),
    ...(data.discounts ?? []).map((d: any) => ({
      color: '#1E8E4A',
      icon: 'checkmark',
      route: '/(tabs)/sales/discountRequest',
      sub: `${d.customerName} · ${rupees(d.requestedPrice)}`,
      title: 'Discount approved',
    })),
    ...(data.calls
      ? [
          {
            color: '#B86E00',
            icon: 'call-outline',
            route: '/(tabs)/sales/followups',
            sub: 'Follow-ups due today',
            title: `${data.calls} ${data.calls === 1 ? 'call' : 'calls'} to make`,
          },
        ]
      : []),
  ];

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View className="flex-row items-center justify-between mb-5">
          <View className="flex-1">
            <Text className={`text-[13px] font-semibold ${muted}`}>
              {day(0).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'short' })}
              {data.me?.store?.name ? ` · ${data.me.store.name}` : ''}
            </Text>
            <Text className={`text-[28px] font-extrabold ${ink}`}>Hello, {data.me?.name?.split(' ')[0] ?? ''}</Text>
          </View>
          <Pressable
            accessibilityLabel="Notifications"
            onPress={() => router.push('/(tabs)/sales/notifications')}
            className="w-11 h-11 rounded-full items-center justify-center bg-white dark:bg-gray-800"
          >
            <Ionicons name="notifications-outline" size={20} color="#5B4BFF" />
            {data.unread > 0 && (
              <View className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full items-center justify-center bg-[#E5383B]">
                <Text className="text-[10px] font-bold text-white">{data.unread}</Text>
              </View>
            )}
          </Pressable>
        </View>

        {data.failed && <Text className="mb-3 text-[13px] text-red-600">Some data did not load. Pull to retry.</Text>}

        <SearchBar onPress={() => router.push('/(tabs)/search' as any)} />

        <View style={softShadow} className={`${card} p-5 flex-row items-end justify-between`}>
          <View className="flex-1">
            <Text className={`text-sm font-semibold ${muted}`}>Today&apos;s sales</Text>
            <Text className={`text-[32px] font-extrabold ${ink}`}>{data.sales ? rupees(today.total) : '—'}</Text>
            {data.sales && (
              <Text className="text-[13px] font-semibold text-[#1E8E4A]">
                {today.count} bills
                {change !== null && ` · ${Math.abs(change)}% ${change >= 0 ? 'more' : 'less'} than yesterday`}
              </Text>
            )}
          </View>
          <View className="flex-row items-end h-14">
            {week.map((d, i) => (
              <View
                key={i}
                className={`w-2 ml-1 rounded-full ${i === 6 ? 'bg-[#5B4BFF]' : 'bg-[#E7E5F0] dark:bg-gray-700'}`}
                style={{ height: Math.max(8, (d.total / max) * 56) }}
              />
            ))}
          </View>
        </View>

        <View className="flex-row justify-between my-5">
          {actions.map((a, i) => (
            <Pressable key={a.label} onPress={() => router.push(a.route)} className="items-center">
              <View
                className={`w-16 h-16 mb-2 rounded-3xl items-center justify-center ${i ? 'bg-white dark:bg-gray-800' : 'bg-[#5B4BFF]'}`}
              >
                <Ionicons name={a.icon} size={26} color={i ? '#5B4BFF' : '#FFFFFF'} />
              </View>
              <Text className={`text-[13px] font-semibold ${ink}`}>{a.label}</Text>
            </Pressable>
          ))}
        </View>

        <View className="flex-row justify-between items-center mb-3">
          <Text className={`text-xl font-extrabold ${ink}`}>Needs you</Text>
          <Pressable onPress={() => router.push('/settings/action-center' as any)}>
            <Text className="text-sm font-bold text-[#5B4BFF]">See all</Text>
          </Pressable>
        </View>
        <View style={softShadow} className={card}>
          {needs.length === 0 && <Text className={`p-4 text-sm ${muted}`}>Nothing needs you right now.</Text>}
          {needs.map((n, i) => (
            <Pressable key={i} onPress={() => router.push(n.route as any)} className="flex-row items-center p-4">
              <View
                className="w-10 h-10 rounded-full items-center justify-center mr-3"
                style={{ backgroundColor: `${n.color}1A` }}
              >
                <Ionicons name={n.icon as any} size={20} color={n.color} />
              </View>
              <View className="flex-1">
                <Text className={`text-[15px] font-bold ${ink}`}>{n.title}</Text>
                <Text className={`text-[13px] ${muted}`}>{n.sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#C3C0D0" />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
