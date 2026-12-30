import { Feather } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { AppImage } from '@/components/ui/AppImage';
import { notifyError, notifySuccess } from '@/lib/toast';
import newPhoneService from '@/services/newPhone.service';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';
import { circle, dot, ink, muted, rupees, soft } from '@/components/stock/kit';

const card = 'mb-3 rounded-3xl bg-white dark:bg-gray-900';
const empty = { color: '', price: '', ram: '8GB', stock: '', stockThreshold: '2', storage: '128GB' };
const SHEET_RAM = [
  { label: '6 GB', value: '6GB' },
  { label: '8 GB', value: '8GB' },
  { label: '12 GB', value: '12GB' },
];
const SHEET_STORAGE = [
  { label: '128 GB', value: '128GB' },
  { label: '256 GB', value: '256GB' },
  { label: '512 GB', value: '512GB' },
];

const compactSpec = (value?: string) => (value ? value.replace(/GB$/i, '') : '');

export default function NewPhoneProfile() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken } = useAuth();
  const [phone, setPhone] = useState<any>(null);
  const [tab, setTab] = useState('Types');
  const [sheet, setSheet] = useState(false);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    newPhoneService
      .getById<any>(String(id), { accessToken })
      .then(res => setPhone(res.data.newPhone))
      .catch(error => notifyError(error, { fallbackMessage: 'Could not load the phone' }));
  }, [accessToken, id]);
  useFocusEffect(load);

  const baseVariant = (phone?.variants ?? []).find((v: any) => v.isBase && v.isActive !== false);

  const addType = async () => {
    const qty = Number(form.stock);
    if (!form.color.trim() || !(Number(form.price) > 0) || form.stock === '') {
      return notifyError('Enter colour, price and quantity');
    }
    const color = form.color.trim();
    const same = (v: any) =>
      v.ram === form.ram && v.storage === form.storage && v.color.toLowerCase() === color.toLowerCase();
    if (phone.variants.some(same)) return notifyError('This type already exists on this phone');

    const baseStock = Number(baseVariant?.stock ?? 0);
    if (baseVariant && baseStock > 0 && qty > baseStock) {
      return notifyError(`Only ${baseStock} units left in base model (${baseVariant.color}).`, {
        title: 'Stock Exceeded',
      });
    }

    setSaving(true);
    try {
      const deductFromBase = Boolean(baseVariant && baseStock > 0 && qty <= baseStock);
      const existing = phone.variants.map((v: any) => ({
        color: v.color,
        discountId: v.discountId ?? null,
        id: v.id,
        isActive: v.isActive,
        isBase: v.isBase,
        price: Number(v.price),
        ram: v.ram,
        stock: deductFromBase && v.id === baseVariant.id ? baseStock - qty : Number(v.stock),
        stockThreshold: Number(v.stockThreshold),
        storage: v.storage,
      }));
      const added = {
        ...form,
        color,
        isActive: true,
        isBase: false,
        price: Number(form.price),
        stock: qty,
        stockThreshold: Number(form.stockThreshold || 0),
      };
      await newPhoneService.updateById(String(id), { variants: [...existing, added] }, undefined, { accessToken });
      const saved = await newPhoneService.getById<any>(String(id), { accessToken });
      setPhone(saved.data.newPhone);
      if (!saved.data.newPhone.variants?.some(same)) {
        return notifyError('The server did not save this type');
      }
      notifySuccess('Type added', `${form.ram}/${form.storage} · ${form.color}`);
      setSheet(false);
      setForm(empty);
      setTab('Types');
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Could not add the type' });
    } finally {
      setSaving(false);
    }
  };

  if (!phone || String(phone.id) !== String(id)) {
    return (
      <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
        <DetailSkeleton />
      </SafeAreaView>
    );
  }

  const variants: any[] = (phone.variants ?? []).filter((v: any) => v.isActive !== false);
  const units = variants.reduce((t, v) => t + Number(v.stock || 0), 0);
  const date = (v?: string) => (v ? new Date(v).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '');
  const spec = phone.spec ?? {};
  const quickSpecs = [
    spec.display
      ? ['Screen', spec.display]
      : ['RAM / Storage', [phone.baseRam, phone.baseStorage].filter(Boolean).join(' / ')],
    spec.battery ? ['Battery', spec.battery] : ['Base colour', phone.baseColor],
    spec.camera ? ['Camera', spec.camera] : ['Base price', rupees(phone.basePrice)],
    spec.processor ? ['Processor', spec.processor] : ['Store', phone.store?.name],
  ].map(([k, v]) => [k, v || 'Not added']);

  const details = [
    ['Brand', phone.brand],
    ['Model', phone.model],
    ['Base type', [`${phone.baseRam}/${phone.baseStorage}`, phone.baseColor].join(' · ')],
    ['Base price', rupees(phone.basePrice)],
    ['Total stock', String(phone.totalStock ?? units)],
    ['Availability', phone.availability === false ? 'Not available' : 'Available'],
    ['Store', phone.store?.name],
    ['Added by', phone.addedBy?.name],
    ['Added on', date(phone.createdAt)],
    ['Updated on', date(phone.updatedAt)],
    ['Phone link', phone.phoneLink],
  ].map(([k, v]) => [k, v || 'Not added']);
  const offer = Number(phone.discount?.shopDiscount || 0) + Number(phone.discount?.companyDiscount || 0);
  const photo = String(phone.basePhoto ?? '');

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <View className="flex-row justify-between mb-3">
          <Pressable accessibilityLabel="Go back" onPress={() => router.back()} style={soft} className={circle}>
            <Feather name="chevron-left" size={22} color="#15121F" />
          </Pressable>
          <Pressable
            accessibilityLabel="Edit phone"
            onPress={() => router.push(`/(tabs)/newPhone/EditNewPhone?id=${id}`)}
            style={soft}
            className={circle}
          >
            <Feather name="edit-2" size={19} color="#5B4BFF" />
          </Pressable>
        </View>

        <View className="flex-row items-center mb-4">
          <View
            style={soft}
            className="w-24 h-28 mr-4 rounded-3xl items-center justify-center bg-white dark:bg-gray-900 overflow-hidden"
          >
            <AppImage
              fallbackSource={require('@/assets/images/phone-placeholder.png')}
              resizeMode={photo.startsWith('http') ? 'cover' : 'contain'}
              style={photo.startsWith('http') ? { height: '100%', width: '100%' } : { height: 88, width: 80 }}
              uri={photo.startsWith('http') ? photo : undefined}
            />
          </View>
          <View className="flex-1 min-w-0">
            <Text className={`text-[13px] ${muted}`}>{phone.brand}</Text>
            <Text numberOfLines={2} className={`text-2xl font-extrabold ${ink}`}>
              {phone.model}
            </Text>
            <View className="flex-row flex-wrap mt-1.5 gap-2">
              <Text className="px-2.5 py-1 rounded-full text-xs font-bold text-[#15803D] bg-[#E8F8EE]">
                ● {units} in stock
              </Text>
              {offer > 0 && (
                <Text className="px-2.5 py-1 rounded-full text-xs font-bold text-[#5B4BFF] bg-[#EEECFF]">
                  Offer {rupees(offer)}
                </Text>
              )}
            </View>
          </View>
        </View>

        <View className="flex-row justify-between">
          {['Types', 'Details', 'Offers'].map(t => (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              style={tab === t ? undefined : soft}
              className={`w-[32%] h-10 rounded-full items-center justify-center ${
                tab === t ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
              }`}
            >
              <Text className={`text-[13px] font-bold ${tab === t ? 'text-white' : ink}`}>{t}</Text>
            </Pressable>
          ))}
        </View>

        <View className="flex-row justify-between items-center my-3.5">
          <Text className={`text-xl font-extrabold ${ink}`}>{tab}</Text>
          {tab === 'Types' && (
            <Text onPress={() => setSheet(true)} className="font-bold text-[#5B4BFF]">
              + Add type
            </Text>
          )}
        </View>

        {tab === 'Types' && (
          <>
            <View style={soft} className={card}>
              {variants.length === 0 ? (
                <Text className={`p-4 text-sm ${muted}`}>No variants added yet.</Text>
              ) : (
                variants.map((v, idx) => {
                  const stockNum = Number(v.stock || 0);
                  const threshold = Number(v.stockThreshold || 0);
                  const pillBg =
                    stockNum <= 0 ? 'bg-[#FDECEC]' : stockNum <= threshold ? 'bg-[#FDF3E3]' : 'bg-[#E8F8EE]';
                  const pillText =
                    stockNum <= 0 ? 'text-[#D93025]' : stockNum <= threshold ? 'text-[#B45309]' : 'text-[#15803D]';
                  return (
                    <View
                      key={v.id}
                      className={`flex-row items-center p-4 ${
                        idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                      }`}
                    >
                      <View className="w-3.5 h-3.5 mr-3 rounded-full" style={{ backgroundColor: dot(v.color) }} />
                      <View className="flex-1 min-w-0 mr-2">
                        <Text numberOfLines={1} className={`text-[15px] font-bold ${ink}`}>
                          {compactSpec(v.ram)}/{compactSpec(v.storage)} · {v.color}
                          {v.isBase ? ' (Base)' : ''}
                        </Text>
                        <Text className={`text-[13px] ${muted}`}>
                          {stockNum <= 0 ? 'Sold out' : stockNum <= threshold ? 'Low stock' : 'IMEI scan at sale'}
                        </Text>
                      </View>
                      <View className="items-end">
                        <Text className={`text-[15px] font-bold ${ink}`}>{rupees(v.price)}</Text>
                        <View className={`mt-1 px-2.5 py-0.5 rounded-full ${pillBg}`}>
                          <Text className={`text-[11px] font-bold ${pillText}`}>{stockNum} left</Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>

            <View style={soft} className={`px-4 ${card}`}>
              {quickSpecs.map(([k, v], idx) => (
                <View
                  key={k}
                  className={`flex-row justify-between py-3 ${
                    idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                  }`}
                >
                  <Text className={`text-sm ${muted}`}>{k}</Text>
                  <Text className={`flex-1 ml-4 text-right text-sm font-bold ${ink}`}>{v}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {tab === 'Details' && (
          <View style={soft} className={`px-4 ${card}`}>
            {details.map(([k, v], idx) => (
              <View
                key={k}
                className={`flex-row justify-between py-3 ${
                  idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                }`}
              >
                <Text className={`text-sm ${muted}`}>{k}</Text>
                <Text className={`flex-1 ml-4 text-right text-sm font-bold ${ink}`}>{v}</Text>
              </View>
            ))}
          </View>
        )}

        {tab === 'Offers' && (
          <View style={soft} className={`p-4 ${card}`}>
            <Text className={`text-sm ${muted}`}>{offer ? `${rupees(offer)} off on this phone` : 'No offers'}</Text>
          </View>
        )}
      </ScrollView>

      <View className="flex-row justify-between px-5 pb-4 pt-2">
        <Pressable
          onPress={() => router.push('/(tabs)/sales/discountRequest/AddDiscountRequest')}
          className="w-[46%] h-[52px] flex-row rounded-full items-center justify-center bg-[#EEECFF]"
        >
          <Feather name="tag" size={17} color="#5B4BFF" />
          <Text className="ml-2 font-bold text-[#5B4BFF]">Ask discount</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/(tabs)/sales/add')}
          className="w-[51%] h-[52px] flex-row rounded-full items-center justify-center bg-[#5B4BFF]"
        >
          <Feather name="plus" size={19} color="#FFFFFF" />
          <Text className="ml-1 font-bold text-white">Sell</Text>
        </Pressable>
      </View>

      <Modal visible={sheet} transparent animationType="fade" onRequestClose={() => setSheet(false)}>
        <View className="flex-1 justify-end bg-black/30">
          <Pressable accessibilityLabel="Close" className="flex-1" onPress={() => setSheet(false)} />
          <View
            className="p-5 bg-[#F3F2F8] dark:bg-gray-950"
            style={{ borderTopLeftRadius: 32, borderTopRightRadius: 32 }}
          >
            <View className="self-center w-9 h-1 mb-3 rounded-full bg-gray-300" />
            <Text className={`mb-3 text-xl font-extrabold ${ink}`}>Add a new type</Text>
            {(
              [
                ['RAM', 'ram', SHEET_RAM],
                ['Storage', 'storage', SHEET_STORAGE],
              ] as const
            ).map(([title, key, options]) => (
              <View key={key} className="mb-3">
                <Text className={`mb-2 text-[13px] font-semibold ${muted}`}>{title}</Text>
                <View className="flex-row justify-between">
                  {options.map(o => {
                    const active = form[key] === o.value;
                    return (
                      <Pressable
                        key={o.value}
                        onPress={() => setForm({ ...form, [key]: o.value })}
                        style={soft}
                        className={`w-[32%] h-12 rounded-2xl border-2 items-center justify-center bg-white dark:bg-gray-900 ${
                          active ? 'border-[#5B4BFF]' : 'border-transparent'
                        }`}
                      >
                        <Text className={`text-sm font-bold ${ink}`}>{o.label}</Text>
                        {active && (
                          <View className="absolute -top-2 -right-1 w-[18px] h-[18px] rounded-full items-center justify-center bg-[#5B4BFF]">
                            <Feather name="check" size={12} color="#FFFFFF" />
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
            <View className="flex-row flex-wrap justify-between">
              {(
                [
                  ['Colour', 'color', 'Lilac'],
                  ['Price (₹)', 'price', '33999'],
                  ['How many?', 'stock', '3'],
                  ['Alert below', 'stockThreshold', '2'],
                ] as const
              ).map(([title, key, placeholder]) => (
                <View key={key} className="w-[48.5%] mb-3">
                  <Text className={`mb-1 text-[13px] font-semibold ${muted}`}>{title}</Text>
                  <TextInput
                    value={form[key]}
                    placeholder={placeholder}
                    placeholderTextColor="#9CA3AF"
                    onChangeText={v => setForm({ ...form, [key]: key === 'color' ? v : v.replace(/\D/g, '') })}
                    keyboardType={key === 'color' ? 'default' : 'numeric'}
                    style={{ minWidth: 0 }}
                    className={`h-12 px-3 rounded-2xl bg-white dark:bg-gray-900 ${ink}`}
                  />
                </View>
              ))}
            </View>
            {!!baseVariant && Number(baseVariant.stock) > 0 && (
              <Text className="mb-3 text-[12px] font-semibold text-[#5B4BFF]">
                Deducts from base model ({baseVariant.color}: {baseVariant.stock} left).
              </Text>
            )}
            <Pressable
              disabled={saving}
              onPress={addType}
              className="h-[52px] rounded-full items-center justify-center bg-[#5B4BFF]"
            >
              <Text className="text-base font-bold text-white">{saving ? 'Saving…' : 'Add type'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
