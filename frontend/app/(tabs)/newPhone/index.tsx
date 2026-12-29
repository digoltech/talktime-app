import { Feather } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { notifyInfo } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import newPhoneService from '@/services/newPhone.service';
import { circle, dot, ink, muted, rupees, soft } from '@/components/stock/kit';

const brands = ['All', 'Samsung', 'Apple', 'Xiaomi', 'Vivo', 'Oppo'];

export default function Stock() {
  const router = useRouter();
  const { accessToken, role, storeId } = useAuth();
  const [brand, setBrand] = useState('All');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(10);
  const [type, setType] = useState<'New' | 'Old'>('New');
  const [phones, setPhones] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [low, setLow] = useState(0);
  const [status, setStatus] = useState('Loading…');

  useFocusEffect(
    useCallback(() => {
      let stale = false;
      // Non-admins see only their own store
      const store = role === 'ADMIN' ? undefined : (storeId ?? -1);
      const params = { brand: brand === 'All' ? undefined : brand, limit, page: 1, search: search || undefined };
      setStatus('Loading…');
      const isNew = type === 'New';
      newPhoneService
        .get<any>(isNew ? '/newPhones' : '/oldPhones', { params: { ...params, storeId: store } }, { accessToken })
        .then(async ({ data }) => {
          let list: any[] = (isNew ? data.newPhones : data.oldPhones) ?? [];
          // Colours of each new phone come from its variants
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
          setTotal(data.total ?? list.length);
          setStatus('');
        })
        .catch(() => !stale && setStatus('Could not load stock'));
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
    `h-10 px-4 mr-2 rounded-full justify-center ${on ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'}`;
  const label = (on: boolean) => `text-[13px] font-bold ${on ? 'text-white' : ink}`;

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between mb-3">
          <View>
            <Text className={`text-[13px] font-semibold ${muted}`}>
              {total} {type === 'New' ? 'models' : 'old phones'}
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
          {(['New', 'Old'] as const).map(t => (
            <Pressable
              key={t}
              onPress={() => {
                if (t === type) return;
                setPhones([]);
                setTotal(0);
                setLimit(10);
                setType(t);
              }}
              className={`w-[48.5%] h-11 rounded-full items-center justify-center ${type === t ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'}`}
            >
              <Text className={label(type === t)}>
                {t} phones {type === t ? total : ''}
              </Text>
            </Pressable>
          ))}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {brands.map(b => (
            <Pressable key={b} onPress={() => setBrand(b)} className={chip(brand === b)}>
              <Text className={label(brand === b)}>{b}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {type === 'New' && low > 0 && (
          <View style={soft} className="flex-row items-center p-3 mt-3 rounded-3xl bg-white dark:bg-gray-900">
            <View className="w-10 h-10 mr-3 rounded-full items-center justify-center bg-[#FFF1E0]">
              <Feather name="alert-triangle" size={19} color="#B86E00" />
            </View>
            <View>
              <Text className={`text-[15px] font-bold ${ink}`}>{low} items running low</Text>
              <Text className={`text-[13px] ${muted}`}>Order before they finish</Text>
            </View>
          </View>
        )}

        {(!!status || !phones.length) && <Text className={`mt-6 text-center ${muted}`}>{status || 'No phones'}</Text>}
        <View className="flex-row flex-wrap justify-between mt-3">
          {phones.map(p => {
            const isNew = type === 'New';
            const colors: string[] = [
              ...new Set<string>((isNew ? (p.variants ?? []).map((v: any) => v.color) : []).filter(Boolean)),
            ];
            const photo = String(p.basePhoto ?? '');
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
                className="w-[48.5%] mb-3 rounded-3xl overflow-hidden bg-white dark:bg-gray-900"
              >
                <View className="w-full h-36 bg-[#F6F5FA] dark:bg-gray-800 overflow-hidden items-center justify-center">
                  <Image
                    source={
                      photo.startsWith('http') ? { uri: photo } : require('@/assets/images/phone-placeholder.png')
                    }
                    resizeMode={photo.startsWith('http') ? 'cover' : 'contain'}
                    style={photo.startsWith('http') ? { height: '100%', width: '100%' } : { height: 108, width: 108 }}
                  />
                </View>
                <View className="p-3">
                  <Text numberOfLines={1} className={`text-[15px] font-bold ${ink}`}>
                    {p.brand}
                  </Text>
                  <Text numberOfLines={2} className={`h-10 text-[13px] leading-5 ${muted}`}>
                    {[p.model, [p.baseRam ?? p.ram, p.baseStorage ?? p.storage].filter(Boolean).join('/')]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                  <View className="h-4 flex-row mt-1">
                    {colors.slice(0, 5).map(c => (
                      <View
                        key={c}
                        className="w-3.5 h-3.5 mr-1.5 rounded-full border border-gray-200"
                        style={{ backgroundColor: dot(c) }}
                      />
                    ))}
                  </View>
                  <Text className={`mt-1 text-[15px] font-extrabold ${ink}`}>
                    {rupees(isNew ? p.basePrice : p.finalPurchasePrice)}
                  </Text>
                  <Text className={`text-xs ${muted}`}>
                    {isNew
                      ? `${p.totalStock ?? 0} left`
                      : [p.condition, p.purchaseStatus, p.imei && `IMEI …${String(p.imei).slice(-4)}`]
                          .filter(Boolean)
                          .join(' · ')}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        {phones.length < total && (
          <Text onPress={() => setLimit(l => l + 10)} className="py-3 text-center font-bold text-[#5B4BFF]">
            Load more
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
