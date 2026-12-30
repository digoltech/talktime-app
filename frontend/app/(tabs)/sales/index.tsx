import { Feather } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import * as B from '@/components/sales/billKit';
import * as Kit from '@/components/home/HomeKit';
import { mapApiError } from '@/lib/errors/mapApiError';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';
import { AdminExportModal } from '@/components/common/AdminExportModal';
import notificationsService from '@/services/crm/notifications.service';

const filters = ['Today', 'Yesterday', 'This week', 'Cash', 'UPI', 'Card'];

export default function Bills() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [filter, setFilter] = useState('Today');
  const [search, setSearch] = useState('');
  const [sales, setSales] = useState<any[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [edited, setEdited] = useState<number[]>([]);
  const [store, setStore] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadBills = useCallback(async () => {
    const get: Kit.Get = async (url, params) =>
      (await notificationsService.get<any>(url, { params }, { accessToken })).data;
    const startDate = Kit.iso(Kit.daysAgo(filter === 'Today' ? 0 : filter === 'Yesterday' ? 1 : 6));
    const endDate = Kit.iso(Kit.daysAgo(filter === 'Yesterday' ? 1 : 0));

    setLoading(true);
    setErrorMessage(null);
    Kit.getAll(get, '/sales', 'sales', { endDate, startDate })
      .then(r => {
        setSales(r.items);
        setStore(current => r.items[0]?.store?.name ?? current);
      })
      .catch(err => {
        setSales([]);
        setErrorMessage(mapApiError(err, { action: 'Load bills' }).message);
      })
      .finally(() => {
        setLoading(false);
      });

    // Extra details: phone names and which bills were edited. The list still works without them
    Promise.allSettled([
      Kit.getAll(get, '/newPhones', 'newPhones'),
      Kit.getAll(get, '/oldPhones', 'oldPhones'),
      get('/activities/recent', { activityType: 'BILL_EDITED', limit: 100 }),
    ]).then(([n, o, a]) => {
      const found: Record<string, string> = {};
      if (n.status === 'fulfilled') n.value.items.forEach(p => (found[`NEW_PHONE:${p.id}`] = p.model));
      if (o.status === 'fulfilled') o.value.items.forEach(p => (found[`OLD_PHONE:${p.id}`] = p.model));
      setNames(found);
      if (a.status === 'fulfilled') setEdited((a.value?.data?.activities ?? []).map((x: any) => x.entityId));
    });
  }, [accessToken, filter]);

  useFocusEffect(
    useCallback(() => {
      void loadBills();
    }, [loadBills]),
  );

  const method = ['Cash', 'UPI', 'Card'].includes(filter) ? filter.toUpperCase() : null;
  const q = search.trim().toLowerCase();
  const list = sales.filter(
    s =>
      (!method || s.paymentMethod === method) &&
      (!q ||
        String(s.id).includes(q.replace('#', '')) ||
        s.customer?.name?.toLowerCase().includes(q) ||
        s.customer?.phoneNumber?.includes(q)),
  );
  // Cancelled bills are listed but not counted as money
  const paid = list.filter(s => s.status !== 'CANCELLED');
  const total = paid.reduce((t, s) => t + Number(s.totalPrice || 0), 0);

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 14 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between mb-3">
          <View>
            <Text className={`text-[13px] font-semibold ${B.muted}`}>{store || 'My store'}</Text>
            <Text className={`text-[28px] leading-[32px] font-extrabold ${B.ink}`}>Bills</Text>
          </View>
          <AdminExportModal
            endpoint="/sales/export"
            title="Export bills"
            trigger={open => <B.CircleButton icon="download" label="Export bills" onPress={open} />}
          />
        </View>

        <View style={B.soft} className="h-12 flex-row items-center px-4 mb-3.5 rounded-full bg-white dark:bg-gray-900">
          <Feather name="search" size={18} color="#6B6780" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search bill no., name or phone"
            placeholderTextColor="#8A869E"
            className={`flex-1 min-w-0 ml-2.5 text-[15px] ${B.ink}`}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -18 }}
          contentContainerStyle={{ gap: 8, paddingBottom: 12, paddingHorizontal: 18 }}
        >
          {filters.map(f => {
            const on = filter === f;
            return (
              <Pressable
                key={f}
                onPress={() => setFilter(f)}
                style={B.soft}
                className={`h-[37px] px-4 flex-row items-center rounded-full ${on ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'}`}
              >
                <Text className={`text-[13px] font-bold ${on ? 'text-white' : B.ink}`}>{f}</Text>
                {on && !loading && !errorMessage && (
                  <Text className="ml-1.5 text-[13px] font-bold text-white/80">{list.length}</Text>
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        <View className="flex-row justify-between mb-3.5">
          {[
            ['Total', B.shortRupees(total)],
            ['Bills', String(list.length)],
            ['Avg.', B.shortRupees(paid.length ? total / paid.length : 0)],
          ].map(([label, value]) => (
            <View key={label} style={B.soft} className={`w-[31.5%] h-[86px] px-3 py-3.5 ${B.card}`}>
              <Text className={`text-[13px] font-semibold ${B.muted}`}>{label}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit className={`text-[20px] font-extrabold ${B.ink}`}>
                {value}
              </Text>
            </View>
          ))}
        </View>

        {loading && !sales.length ? (
          <ListSkeleton rows={4} showSearch={false} />
        ) : errorMessage && !sales.length ? (
          <EmptyStateCard
            actionLabel="Retry"
            description={errorMessage}
            icon="alert-circle"
            iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
            iconColor="#D93025"
            onAction={() => void loadBills()}
            title="Could not load bills"
          />
        ) : !list.length ? (
          <EmptyStateCard
            actionLabel={search ? 'Clear search' : undefined}
            description={
              search ? 'No bills match your search query.' : `No bills recorded for ${filter.toLowerCase()}.`
            }
            icon="file-text"
            onAction={search ? () => setSearch('') : undefined}
            title="No bills found"
          />
        ) : (
          <View style={B.soft} className={B.card}>
            {list.map((s, i) => {
              const cancelled = s.status === 'CANCELLED';
              const item = names[`${s.inventoryType}:${s.inventoryId}`];
              return (
                <Pressable
                  key={s.id}
                  onPress={() => router.push(`/(tabs)/sales/SaleProfile?id=${s.id}`)}
                  className={`flex-row items-center pl-3.5 pr-3 py-[11px] ${i ? B.line : ''}`}
                >
                  <View className="w-10 h-10 mr-3 rounded-full items-center justify-center bg-[#EEECFF] dark:bg-gray-800">
                    <Text className="text-sm font-bold text-[#5B4BFF]">{B.initials(s.customer?.name)}</Text>
                  </View>
                  <View className="flex-1 min-w-0 mr-2">
                    <Text numberOfLines={1} className={`text-[15px] font-bold ${B.ink}`}>
                      {s.customer?.name ?? 'Walk-in'}
                    </Text>
                    <Text numberOfLines={1} className={`text-[13px] ${B.muted}`}>
                      {[item ?? `#${s.id}`, B.methodName(s.paymentMethod), B.time(s.createdAt)].join(' · ')}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className={`text-sm font-bold ${B.ink}`}>{B.rupees(s.totalPrice)}</Text>
                    {cancelled ? <B.Badge red text="Cancelled" /> : edited.includes(s.id) && <B.Badge text="Edited" />}
                  </View>
                  <Feather name="chevron-right" size={18} color="#C3C0D0" style={{ marginLeft: 8 }} />
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
