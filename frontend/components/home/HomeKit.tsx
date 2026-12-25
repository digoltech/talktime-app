import { useCallback, useState } from 'react';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { softShadow } from '@/components/search/SearchBar';
import notificationsService from '@/services/crm/notifications.service';

export const ink = 'text-[#15121F] dark:text-white';
export const muted = 'text-[#6B6780] dark:text-gray-400';
export const rupees = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
export const sum = (list: any[]) => list.reduce((t, s) => t + Number(s.totalPrice || 0), 0);
export const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d;
};
export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export type Get = (url: string, params?: Record<string, unknown>) => Promise<any>;

/* Reads up to 10 pages; `partial` tells the screen that totals are incomplete */
export const getAll = async (get: Get, url: string, key: string, params: Record<string, unknown> = {}) => {
  const items: any[] = [];
  for (let page = 1; page <= 10; page++) {
    const res = await get(url, { ...params, limit: 100, page });
    const rows: any[] = res?.[key] ?? [];
    items.push(...rows);
    const total = res?.total ?? res?.pagination?.total;
    if (rows.length < 100 || (total && items.length >= total)) return { items, partial: false };
  }
  return { items, partial: true };
};

/* Each request settles on its own; a failed one leaves its value undefined */
export function useHomeData(requests: (get: Get) => Record<string, Promise<any>>) {
  const { accessToken } = useAuth();
  const [data, setData] = useState<any>({});
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const get: Get = async (url, params) =>
      (await notificationsService.get<any>(url, { params }, { accessToken })).data;
    const jobs = { me: get('/users/me'), unread: get('/notifications/unread-count'), ...requests(get) };
    const results = await Promise.allSettled(Object.values(jobs));
    const next: any = { failed: results.some(r => r.status === 'rejected') };
    Object.keys(jobs).forEach((k, i) => {
      const r = results[i];
      next[k] = r.status === 'fulfilled' ? r.value : undefined;
    });
    setData(next);
  }, [accessToken, requests]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return { data, refresh, refreshing };
}

export function HomeScreen({
  children,
  data,
  refresh,
  refreshing,
  subtitle,
}: ReturnType<typeof useHomeData> & { children: React.ReactNode; subtitle: string }) {
  const router = useRouter();
  const me = data.me?.data?.user ?? data.me?.data ?? data.me?.user ?? data.me;
  const unread = Number(data.unread?.data?.unreadCount ?? data.unread?.unreadCount ?? 0);
  const date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'short' });

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView
        contentContainerStyle={{ padding: 20 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      >
        <View className="flex-row items-center justify-between mb-4">
          <View className="flex-1">
            <Text className={`text-[13px] font-semibold ${muted}`}>
              {date} · {subtitle}
            </Text>
            <Text className={`text-[28px] font-extrabold ${ink}`}>Hello, {me?.name?.split(' ')[0] ?? ''}</Text>
          </View>
          <Pressable
            accessibilityLabel="Notifications"
            onPress={() => router.push('/(tabs)/sales/notifications')}
            style={softShadow}
            className="w-11 h-11 rounded-full items-center justify-center bg-white dark:bg-gray-800"
          >
            <Feather name="bell" size={20} color="#5B4BFF" />
            {unread > 0 && (
              <View className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full items-center justify-center bg-[#E5383B]">
                <Text className="text-[10px] font-bold text-white">{unread}</Text>
              </View>
            )}
          </Pressable>
        </View>
        {data.failed && <Text className="mb-3 text-[13px] text-red-600">Some data did not load. Pull to retry.</Text>}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <View style={softShadow} className={`rounded-3xl bg-white dark:bg-gray-900 ${className}`}>
      {children}
    </View>
  );
}

export function Heading({ action, onPress, title }: { title: string; action?: string; onPress?: () => void }) {
  return (
    <View className="flex-row items-center justify-between mt-5 mb-3">
      <Text className={`text-xl font-extrabold ${ink}`}>{title}</Text>
      {!!action && (
        <Text onPress={onPress} className="text-sm font-bold text-[#5B4BFF]">
          {action}
        </Text>
      )}
    </View>
  );
}

type RowProps = {
  icon: string;
  title: string;
  sub?: string;
  right?: string;
  color?: string;
  onPress?: () => void;
};

export function Row({ color = '#5B4BFF', icon, onPress, right, sub, title }: RowProps) {
  return (
    <Pressable onPress={onPress} className="flex-row items-center p-4">
      <View
        className="w-10 h-10 mr-3 rounded-full items-center justify-center"
        style={{ backgroundColor: `${color}1A` }}
      >
        <Ionicons name={icon as any} size={20} color={color} />
      </View>
      <View className="flex-1">
        <Text className={`text-[15px] font-bold ${ink}`}>{title}</Text>
        {!!sub && <Text className={`text-[13px] ${muted}`}>{sub}</Text>}
      </View>
      {!!right && <Text className={`mr-2 text-sm font-bold ${ink}`}>{right}</Text>}
      {onPress && <Ionicons name="chevron-forward" size={18} color="#C3C0D0" />}
    </Pressable>
  );
}

export function Stat({ label, note, value, warn }: { label: string; value: string; note: string; warn?: boolean }) {
  return (
    <Card className="w-[48%] p-4">
      <Text className={`text-[13px] font-semibold ${muted}`}>{label}</Text>
      <Text className={`text-2xl font-extrabold ${ink}`}>{value}</Text>
      <Text className={`text-xs font-semibold ${warn ? 'text-[#C62828]' : 'text-[#1E8E4A]'}`}>{note}</Text>
    </Card>
  );
}
