import { Feather } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { notifyInfo } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import { mapApiError } from '@/lib/errors/mapApiError';
import newPhoneService from '@/services/newPhone.service';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { CardSkeleton } from '@/components/feedback/CardSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';
import { circle, ink, muted, rupees, soft } from '@/components/stock/kit';

const brands = ['All', 'Samsung', 'Apple', 'Xiaomi', 'Vivo', 'Oppo'];
const PAGE_SIZE = 6;

export default function Stock() {
  const router = useRouter();
  const { accessToken, role, storeId } = useAuth();
  const [brand, setBrand] = useState('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [type, setType] = useState<'New' | 'Old'>('New');
  const [phones, setPhones] = useState<any[]>([]);
  const [newTotal, setNewTotal] = useState(0);
  const [oldTotal, setOldTotal] = useState(0);
  const [low, setLow] = useState(0);
  const [storeName, setStoreName] = useState('Main Store');
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { handleSearchInput, resetSearch, searchInput } = useDebouncedSearch({
    delayMs: 400,
    minLength: 2,
    onDebouncedChange: value => {
      setSearch(value);
      setPage(1);
    },
  });

  const loadStock = useCallback(async () => {
    const store = role === 'ADMIN' ? undefined : (storeId ?? -1);
    const params = {
      brand: brand === 'All' ? undefined : brand,
      limit: PAGE_SIZE,
      page,
      search: search || undefined,
    };

    setLoading(true);
    setErrorMessage(null);
    const isNew = type === 'New';
    try {
      const { data } = await newPhoneService.get<any>(
        isNew ? '/newPhones' : '/oldPhones',
        { params: { ...params, storeId: store } },
        { accessToken },
      );
      let list: any[] = (isNew ? data.newPhones : data.oldPhones) ?? [];
      if (isNew) {
        list = await Promise.all(
          list.map(async p => {
            if (Array.isArray(p.variants)) return p;
            const detail = await newPhoneService.getById<any>(p.id, { accessToken }).catch(() => null);
            return { ...p, ...detail?.data?.newPhone };
          }),
        );
      }
      setPhones(list);
      const count = data.total ?? list.length;
      setTotalPages(Math.max(1, Number(data.totalPages || Math.ceil(count / PAGE_SIZE))));
      if (isNew) setNewTotal(count);
      else setOldTotal(count);
      const firstStore = list.find(p => p.store?.name)?.store?.name;
      if (firstStore) setStoreName(firstStore);
    } catch (err) {
      setPhones([]);
      setErrorMessage(mapApiError(err, { action: 'Load stock' }).message);
    } finally {
      setLoading(false);
    }

    newPhoneService
      .get<any>(isNew ? '/oldPhones' : '/newPhones', { params: { limit: 1, page: 1, storeId: store } }, { accessToken })
      .then(({ data }) => {
        const count = data.total ?? 0;
        if (isNew) setOldTotal(count);
        else setNewTotal(count);
      })
      .catch(() => undefined);

    newPhoneService
      .get<any>('/newPhones/low-stock', { params: { storeId: store } }, { accessToken })
      .then(({ data }) => setLow(data.phones?.length ?? 0))
      .catch(() => undefined);
  }, [accessToken, brand, page, role, search, storeId, type]);

  useFocusEffect(
    useCallback(() => {
      void loadStock();
    }, [loadStock]),
  );

  const chip = (on: boolean) =>
    `h-9 px-4 mr-2 rounded-full justify-center ${on ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'}`;
  const label = (on: boolean) => `text-[13px] font-bold ${on ? 'text-white' : ink}`;
  const totalItems = newTotal + oldTotal;

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 110 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between mb-3">
          <View>
            <Text className={`text-[13px] font-semibold ${muted}`}>
              {storeName} · {totalItems.toLocaleString('en-IN')} Items
            </Text>
            <Text className={`text-[28px] font-extrabold ${ink}`}>Stock</Text>
          </View>
          <Pressable
            accessibilityLabel="Add phone"
            onPress={() => router.push('/(tabs)/newPhone/AddNewPhone')}
            style={soft}
            className={circle}
          >
            <Feather name="plus" size={22} color="#5B4BFF" />
          </Pressable>
        </View>

        <View
          style={soft}
          className="h-12 flex-row items-center pl-4 pr-1.5 mb-3 rounded-full bg-white dark:bg-gray-900"
        >
          <Feather name="search" size={19} color="#6B6780" />
          <TextInput
            value={searchInput}
            onChangeText={handleSearchInput}
            placeholder="Search model or scan IMEI"
            placeholderTextColor="#8A869E"
            style={{ minWidth: 0 }}
            className={`flex-1 ml-3 text-[15px] ${ink}`}
          />
          {!!searchInput && (
            <Pressable
              accessibilityLabel="Clear search"
              onPress={() => {
                resetSearch('');
                setPage(1);
              }}
              hitSlop={8}
              className="mx-1"
            >
              <Feather name="x" size={17} color="#8A869E" />
            </Pressable>
          )}
          <Pressable accessibilityLabel="Voice search" onPress={() => notifyInfo('Coming soon')} className="mx-2">
            <Feather name="mic" size={19} color="#5B4BFF" />
          </Pressable>
          <Pressable
            accessibilityLabel="Scan IMEI"
            onPress={() => notifyInfo('Coming soon')}
            className="w-9 h-9 rounded-full items-center justify-center bg-[#5B4BFF]"
          >
            <Feather name="maximize" size={17} color="#FFFFFF" />
          </Pressable>
        </View>

        <View className="flex-row justify-between mb-3">
          {(
            [
              ['New', 'New phone', newTotal],
              ['Old', 'Old phone', oldTotal],
            ] as const
          ).map(([t, title, count]) => {
            const active = type === t;
            return (
              <Pressable
                key={t}
                onPress={() => {
                  if (t === type) return;
                  setPhones([]);
                  setPage(1);
                  setTotalPages(1);
                  setType(t);
                }}
                style={active ? undefined : soft}
                className={`w-[48.5%] h-11 px-4 rounded-full flex-row items-center justify-center ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                }`}
              >
                <Text numberOfLines={1} className={`text-[14px] font-bold ${active ? 'text-white' : ink}`}>
                  {title}
                </Text>
                <Text
                  numberOfLines={1}
                  className={`ml-1.5 text-[13px] font-bold ${active ? 'text-white/90' : 'text-[#5B4BFF]'}`}
                >
                  {count}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {brands.map(b => (
            <Pressable
              key={b}
              onPress={() => {
                setBrand(b);
                setPage(1);
              }}
              style={brand === b ? undefined : soft}
              className={chip(brand === b)}
            >
              <Text className={label(brand === b)}>{b}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {type === 'New' && low > 0 && (
          <Pressable
            onPress={() => notifyInfo(`${low} items running low in stock`, 'Low Stock Alert')}
            style={soft}
            className="flex-row items-center p-3.5 mt-3 rounded-3xl bg-white dark:bg-gray-900"
          >
            <View className="w-10 h-10 mr-3 rounded-full items-center justify-center bg-[#FFF1E0]">
              <Feather name="alert-triangle" size={19} color="#B86E00" />
            </View>
            <View className="flex-1 min-w-0">
              <Text className={`text-[15px] font-bold ${ink}`}>{low} items running low</Text>
              <Text className={`text-[13px] ${muted}`}>Order before they finish</Text>
            </View>
            <Feather name="chevron-right" size={18} color="#C3C0D0" />
          </Pressable>
        )}

        <>
          {loading && !phones.length ? (
            <CardSkeleton cards={2} />
          ) : errorMessage && !phones.length ? (
            <View className="mt-3">
              <EmptyStateCard
                actionLabel="Retry"
                description={errorMessage}
                icon="alert-circle"
                iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
                iconColor="#D93025"
                onAction={() => void loadStock()}
                title="Could not load stock"
              />
            </View>
          ) : !phones.length ? (
            <View className="mt-3">
              <EmptyStateCard
                actionLabel={search || brand !== 'All' ? 'Clear filters' : undefined}
                description={
                  search || brand !== 'All'
                    ? 'Try a different model name or reset filters.'
                    : `No ${type.toLowerCase()} phones available in stock right now.`
                }
                icon="smartphone"
                onAction={
                  search || brand !== 'All'
                    ? () => {
                        resetSearch('');
                        setBrand('All');
                        setPage(1);
                      }
                    : undefined
                }
                title="No phones found"
              />
            </View>
          ) : null}
          <View className="flex-row flex-wrap justify-between mt-3">
            {phones.map(p => {
              const isNew = type === 'New';
              const photo = String(p.basePhoto ?? '');
              const stockCount = Number(p.totalStock ?? 0);
              const variantPrices = (p.variants ?? [])
                .filter((v: any) => v.isActive !== false && Number(v.price) > 0)
                .map((v: any) => Number(v.price));
              const minPrice = variantPrices.length
                ? Math.min(...variantPrices)
                : Number(isNew ? p.basePrice : p.finalPurchasePrice) || 0;
              const isLow = isNew && stockCount <= 2;

              return (
                <Pressable
                  key={p.id}
                  onPress={() =>
                    router.push(
                      isNew
                        ? `/(tabs)/newPhone/NewPhoneProfile?id=${p.id}`
                        : `/(tabs)/oldPhone/OldPhoneProfile?id=${p.id}`,
                    )
                  }
                  style={soft}
                  className="w-[48.5%] p-2.5 mb-3 rounded-3xl bg-white dark:bg-gray-900 items-center"
                >
                  <View className="w-full h-32 rounded-2xl bg-[#F6F5FA] dark:bg-gray-800 items-center justify-center overflow-hidden">
                    <Image
                      source={
                        photo.startsWith('http') ? { uri: photo } : require('@/assets/images/phone-placeholder.png')
                      }
                      resizeMode={photo.startsWith('http') ? 'cover' : 'contain'}
                      style={
                        photo.startsWith('http') ? { height: '100%', width: '100%' } : { height: 98, width: '80%' }
                      }
                    />
                    <View
                      className={`absolute bottom-2 px-2.5 py-0.5 rounded-full ${
                        isLow ? 'bg-[#FFF1E0]' : 'bg-white dark:bg-gray-900'
                      }`}
                    >
                      <Text className={`text-[11px] font-bold ${isLow ? 'text-[#B86E00]' : ink}`}>
                        {isNew ? `${stockCount} left` : p.purchaseStatus || 'Old'}
                      </Text>
                    </View>
                  </View>

                  <Text numberOfLines={1} className={`mt-2.5 text-[15px] font-bold text-center ${ink}`}>
                    {p.model || p.brand}
                  </Text>
                  <Text numberOfLines={1} className={`mt-0.5 text-[12px] text-center ${muted}`}>
                    {p.brand}
                  </Text>

                  <View className="mt-2.5 mb-1 px-3.5 py-1 rounded-full border border-[#5B4BFF]">
                    <Text numberOfLines={1} className="text-[12px] font-bold text-[#5B4BFF]">
                      {isNew ? `from ${rupees(minPrice)}` : rupees(minPrice)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          {totalPages > 1 && (
            <View className="flex-row items-center justify-between mt-2">
              <Pressable
                disabled={page <= 1}
                onPress={() => setPage(p => Math.max(1, p - 1))}
                style={soft}
                className={`h-10 px-4 rounded-full flex-row items-center justify-center bg-white dark:bg-gray-900 ${
                  page <= 1 ? 'opacity-40' : ''
                }`}
              >
                <Feather name="chevron-left" size={16} color="#5B4BFF" />
                <Text className="ml-1 text-[13px] font-bold text-[#5B4BFF]">Prev</Text>
              </Pressable>
              <Text className={`text-[13px] font-semibold ${muted}`}>
                Page {page} of {totalPages}
              </Text>
              <Pressable
                disabled={page >= totalPages}
                onPress={() => setPage(p => Math.min(totalPages, p + 1))}
                style={soft}
                className={`h-10 px-4 rounded-full flex-row items-center justify-center bg-white dark:bg-gray-900 ${
                  page >= totalPages ? 'opacity-40' : ''
                }`}
              >
                <Text className="mr-1 text-[13px] font-bold text-[#5B4BFF]">Next</Text>
                <Feather name="chevron-right" size={16} color="#5B4BFF" />
              </Pressable>
            </View>
          )}
        </>
      </ScrollView>
    </SafeAreaView>
  );
}
