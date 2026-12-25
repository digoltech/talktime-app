import { Feather } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { notifyInfo } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import newPhoneService from '@/services/newPhone.service';
import { circle, ink, muted, rupees, soft } from '@/components/stock/kit';

const brands = ['All', 'Samsung', 'Apple', 'Xiaomi', 'Vivo', 'Oppo'];

export default function Stock() {
  const router = useRouter();
  const { accessToken, role, storeId } = useAuth();
  const [brand, setBrand] = useState('All');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(10);
  const [type, setType] = useState<'New' | 'Old' | 'Accessories'>('New');
  const [phones, setPhones] = useState<any[]>([]);
  const [newTotal, setNewTotal] = useState(0);
  const [oldTotal, setOldTotal] = useState(0);
  const [low, setLow] = useState(0);
  const [storeName, setStoreName] = useState('Main Store');
  const [status, setStatus] = useState('Loading…');

  useFocusEffect(
    useCallback(() => {
      let stale = false;
      const store = role === 'ADMIN' ? undefined : (storeId ?? -1);
      const params = { brand: brand === 'All' ? undefined : brand, limit, page: 1, search: search || undefined };

      if (type === 'Accessories') {
        setPhones([]);
        setStatus('');
        return () => {
          stale = true;
        };
      }

      setStatus('Loading…');
      const isNew = type === 'New';
      newPhoneService
        .get<any>(isNew ? '/newPhones' : '/oldPhones', { params: { ...params, storeId: store } }, { accessToken })
        .then(async ({ data }) => {
          let list: any[] = (isNew ? data.newPhones : data.oldPhones) ?? [];
          if (isNew) {
            list = await Promise.all(
              list.map(async p => {
                if (p.variants?.length) return p;
                const detail = await newPhoneService.getById<any>(p.id, { accessToken }).catch(() => null);
                return { ...p, ...detail?.data?.newPhone };
              }),
            );
          }
          if (stale) return;
          setPhones(list);
          const count = data.total ?? list.length;
          if (isNew) setNewTotal(count);
          else setOldTotal(count);
          const firstStore = list.find(p => p.store?.name)?.store?.name;
          if (firstStore) setStoreName(firstStore);
          setStatus('');
        })
        .catch(() => !stale && setStatus('Could not load stock'));

      newPhoneService
        .get<any>(
          isNew ? '/oldPhones' : '/newPhones',
          { params: { limit: 1, page: 1, storeId: store } },
          { accessToken },
        )
        .then(({ data }) => {
          if (stale) return;
          const count = data.total ?? 0;
          if (isNew) setOldTotal(count);
          else setNewTotal(count);
        })
        .catch(() => undefined);

      newPhoneService
        .get<any>('/newPhones/low-stock', { params: { storeId: store } }, { accessToken })
        .then(({ data }) => !stale && setLow(data.phones?.length ?? 0))
        .catch(() => undefined);

      return () => {
        stale = true;
      };
    }, [accessToken, brand, limit, role, search, storeId, type]),
  );

  const chip = (on: boolean) =>
    `h-9 px-4 mr-2 rounded-full justify-center ${on ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'}`;
  const label = (on: boolean) => `text-[13px] font-bold ${on ? 'text-white' : ink}`;
  const currentTotal = type === 'New' ? newTotal : type === 'Old' ? oldTotal : 0;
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
            value={search}
            onChangeText={setSearch}
            placeholder="Search model or scan IMEI"
            placeholderTextColor="#8A869E"
            style={{ minWidth: 0 }}
            className={`flex-1 ml-3 text-[15px] ${ink}`}
          />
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
              ['New', newTotal],
              ['Old', oldTotal],
              ['Accessories', 0],
            ] as const
          ).map(([t, count]) => {
            const active = type === t;
            return (
              <Pressable
                key={t}
                onPress={() => {
                  if (t === type) return;
                  setPhones([]);
                  setLimit(10);
                  setType(t);
                }}
                style={active ? undefined : soft}
                className={`h-10 px-3.5 rounded-full flex-row items-center justify-center ${
                  t === 'Accessories' ? 'w-[37%]' : 'w-[29.5%]'
                } ${active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'}`}
              >
                <Text numberOfLines={1} className={`text-[13px] font-bold ${active ? 'text-white' : ink}`}>
                  {t}
                </Text>
                <Text
                  numberOfLines={1}
                  className={`ml-1.5 text-[12px] font-bold ${active ? 'text-white/90' : 'text-[#5B4BFF]'}`}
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
              onPress={() => setBrand(b)}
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

        {type === 'Accessories' ? (
          <View style={soft} className="mt-4 p-6 rounded-3xl bg-white dark:bg-gray-900 items-center">
            <Feather name="headphones" size={28} color="#5B4BFF" />
            <Text className={`mt-2 text-[15px] font-bold ${ink}`}>Accessories</Text>
            <Text className={`mt-1 text-[13px] text-center ${muted}`}>
              Accessories stock list will appear here once enabled.
            </Text>
          </View>
        ) : (
          <>
            {(!!status || !phones.length) && (
              <Text className={`mt-6 text-center ${muted}`}>{status || 'No phones'}</Text>
            )}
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
                        resizeMode="contain"
                        style={{ height: 98, width: '80%' }}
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
            {phones.length < currentTotal && (
              <Text onPress={() => setLimit(l => l + 10)} className="py-3 text-center font-bold text-[#5B4BFF]">
                Load more
              </Text>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
