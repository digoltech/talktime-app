import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';
import { SearchBar, softShadow } from '@/components/search/SearchBar';
import notificationsService from '@/services/crm/notifications.service';

type Row = { id: number; title: string; sub: string; right?: string };
type Results = Record<'Phones' | 'Old phones' | 'Customers' | 'Bills', Row[]>;

const empty: Results = { Bills: [], Customers: [], 'Old phones': [], Phones: [] };
const groups = [
  { icon: 'smartphone', name: 'Phones', route: '/(tabs)/newPhone/NewPhoneProfile' },
  { icon: 'repeat', name: 'Old phones', route: '/(tabs)/oldPhone/OldPhoneProfile' },
  { icon: 'user', name: 'Customers', route: '/(tabs)/customers/CustomerProfile' },
  { icon: 'file-text', name: 'Bills', route: '/(tabs)/sales/SaleProfile' },
] as const;
const mask = (p = '') => `${p.slice(0, 2)}XXX XX${p.slice(-3)}`;
const ink = 'text-[#15121F] dark:text-white';

export default function Search() {
  const router = useRouter();
  const { accessToken, role } = useAuth();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [results, setResults] = useState(empty);
  const [searching, setSearching] = useState(false);
  const [status, setStatus] = useState('Type at least 2 letters');

  useEffect(() => {
    const search = query.trim();
    let stale = false;
    const timer = setTimeout(async () => {
      if (search.length < 2) {
        setResults(empty);
        setSearching(false);
        setStatus('Type at least 2 letters');
        return;
      }
      setSearching(true);
      setStatus('');
      const request = async (url: string, params?: Record<string, unknown>) =>
        (await notificationsService.get<any>(url, { params }, { accessToken })).data;

      // Everyone except the admin sees only their own store. Unknown store means no results.
      let storeId: number | undefined;
      if (role !== 'ADMIN') {
        try {
          const res = await request('/users/me');
          const me = res?.data?.user ?? res?.data ?? res?.user ?? res;
          storeId = me?.storeId ?? me?.store?.id;
        } catch {
          storeId = undefined;
        }
        if (stale) return;
        if (!storeId) {
          setResults(empty);
          setSearching(false);
          setStatus('Your store could not be found, so search is off');
          return;
        }
      }
      const get = (url: string) => request(url, { limit: 5, search, storeId });
      const [phones, old, customers, sales] = await Promise.allSettled([
        get('/newPhones'),
        get('/oldPhones'),
        get('/customers'),
        get('/sales'),
      ]);
      if (stale) return;
      const list = (r: PromiseSettledResult<any>, k: string) => (r.status === 'fulfilled' ? (r.value[k] ?? []) : []);
      setResults({
        Bills: list(sales, 'sales').map((s: any) => ({
          id: s.id,
          right: `₹${Number(s.totalPrice || 0).toLocaleString('en-IN')}`,
          sub: `${s.customer?.name ?? ''} · ${s.paymentMethod ?? ''}`,
          title: `Bill #${s.id}`,
        })),
        Customers: list(customers, 'data').map((c: any) => ({
          id: c.id,
          sub: mask(c.phoneNumber),
          title: c.name,
        })),
        'Old phones': list(old, 'oldPhones').map((p: any) => ({
          id: p.id,
          right: Number(p.finalPurchasePrice) > 0 ? `₹${Number(p.finalPurchasePrice).toLocaleString('en-IN')}` : '',
          sub: [p.storage, p.color].filter(Boolean).join(' · '),
          title: `${p.brand ?? ''} ${p.model ?? ''}`.trim(),
        })),
        Phones: list(phones, 'newPhones').map((p: any) => ({
          id: p.id,
          right: `${p.totalStock ?? 0} in stock`,
          sub: p.brand,
          title: p.model,
        })),
      });
      const failed = [phones, old, customers, sales].some(r => r.status === 'rejected');
      setSearching(false);
      setStatus(failed ? 'Some results did not load' : '');
    }, 350);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query, accessToken, role]);

  const total = groups.reduce((t, g) => t + results[g.name].length, 0);

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between mb-4">
          <Pressable
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={softShadow}
            className="w-11 h-11 rounded-full items-center justify-center bg-white dark:bg-gray-800"
          >
            <Feather name="chevron-left" size={22} color="#5B4BFF" />
          </Pressable>
          <Text className={`text-lg font-bold ${ink}`}>Search</Text>
          <View className="w-11" />
        </View>

        <SearchBar value={query} onChangeText={setQuery} autoFocus />

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {['All', ...groups.map(g => g.name)].map(name => (
            <Pressable
              key={name}
              onPress={() => setFilter(name)}
              className={`h-10 px-4 mr-2 rounded-full justify-center ${filter === name ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'}`}
            >
              <Text className={`text-[13px] font-bold ${filter === name ? 'text-white' : ink}`}>
                {name} {name === 'All' ? total : results[name as keyof Results].length}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {searching && (
          <View className="mt-3">
            <ListSkeleton rows={4} showSearch={false} />
          </View>
        )}
        {!searching && !!status && (
          <View className="mt-4">
            <EmptyStateCard
              actionLabel={query.trim().length >= 2 ? 'Retry' : undefined}
              description={status}
              icon="search"
              onAction={query.trim().length >= 2 ? () => setQuery(q => `${q} `.trim()) : undefined}
              title={query.trim().length < 2 ? 'Start searching' : 'Partial search results'}
            />
          </View>
        )}
        {!searching && !status && total === 0 && (
          <View className="mt-4">
            <EmptyStateCard
              actionLabel="Clear search"
              description={`No phones, customers, or bills matched "${query.trim()}".`}
              icon="search"
              onAction={() => setQuery('')}
              title="No matching results"
            />
          </View>
        )}

        {groups.map(g =>
          results[g.name].length && (filter === 'All' || filter === g.name) ? (
            <View key={g.name}>
              <Text className={`mt-4 mb-3 text-xl font-extrabold ${ink}`}>{g.name}</Text>
              <View style={softShadow} className="rounded-3xl bg-white dark:bg-gray-900">
                {results[g.name].map(r => (
                  <Pressable
                    key={r.id}
                    onPress={() => router.push({ params: { id: r.id }, pathname: g.route })}
                    className="flex-row items-center p-4"
                  >
                    <View className="w-10 h-10 mr-3 rounded-full items-center justify-center bg-[#5B4BFF1A]">
                      <Feather name={g.icon} size={19} color="#5B4BFF" />
                    </View>
                    <View className="flex-1">
                      <Text className={`text-[15px] font-bold ${ink}`}>{r.title}</Text>
                      <Text className="text-[13px] text-[#6B6780] dark:text-gray-400">{r.sub}</Text>
                    </View>
                    <Text className={`mr-2 text-[13px] font-bold ${ink}`}>{r.right}</Text>
                    <Feather name="chevron-right" size={18} color="#C3C0D0" />
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null,
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
