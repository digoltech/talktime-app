import { Feather } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Image, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import newPhoneService from '@/services/newPhone.service';
import { circle, dot, ink, muted, rupees, soft } from '@/components/stock/kit';

const card = 'mb-3 rounded-3xl bg-white dark:bg-gray-900';
const empty = { color: '', price: '', ram: '8GB', stock: '', stockThreshold: '2', storage: '128GB' };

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

  const addType = async () => {
    if (!form.color.trim() || !(Number(form.price) > 0) || form.stock === '') {
      return notifyError('Enter colour, price and quantity');
    }
    const color = form.color.trim();
    const same = (v: any) =>
      v.ram === form.ram && v.storage === form.storage && v.color.toLowerCase() === color.toLowerCase();
    // The database allows one variant per RAM + storage + colour
    if (phone.variants.some(same)) return notifyError('This type already exists on this phone');
    setSaving(true);
    try {
      // Send existing types unchanged, plus the new one (same shape as the Edit screen)
      const existing = phone.variants.map((v: any) => ({
        color: v.color,
        discountId: v.discountId ?? null,
        id: v.id,
        isActive: v.isActive,
        isBase: v.isBase,
        price: Number(v.price),
        ram: v.ram,
        stock: Number(v.stock),
        stockThreshold: Number(v.stockThreshold),
        storage: v.storage,
      }));
      const added = {
        ...form,
        color,
        isActive: true,
        isBase: false,
        price: Number(form.price),
        stock: Number(form.stock),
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
    return <Text className={`p-10 text-center ${muted}`}>Loading…</Text>;
  }

  const variants: any[] = (phone.variants ?? []).filter((v: any) => v.isActive !== false);
  const units = variants.reduce((t, v) => t + Number(v.stock || 0), 0);
  const date = (v?: string) => (v ? new Date(v).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '');
  // Only what the NewPhone table holds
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
            className="w-24 h-28 mr-4 rounded-3xl items-center justify-center bg-white dark:bg-gray-900"
          >
            <Image
              source={require('@/assets/images/phone-placeholder.png')}
              style={{ height: 88, width: 80 }}
              resizeMode="contain"
            />
          </View>
          <View className="flex-1">
            <Text className={`text-[13px] ${muted}`}>{phone.brand}</Text>
            <Text className={`text-2xl font-extrabold ${ink}`}>{phone.model}</Text>
            <View className="flex-row mt-1">
              <Text className="mr-2 px-2 py-1 rounded-full text-xs font-bold text-[#1E8E4A] bg-[#E8F5EC]">
                ● {units} in stock
              </Text>
              {offer > 0 && (
                <Text className="px-2 py-1 rounded-full text-xs font-bold text-[#5B4BFF] bg-[#EEECFF]">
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
              className={`w-[32%] h-10 rounded-full items-center justify-center ${tab === t ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'}`}
            >
              <Text className={`text-[13px] font-bold ${tab === t ? 'text-white' : ink}`}>{t}</Text>
            </Pressable>
          ))}
        </View>
        <View className="flex-row justify-between items-center my-3">
          <Text className={`text-xl font-extrabold ${ink}`}>{tab}</Text>
          {tab === 'Types' && (
            <Text onPress={() => setSheet(true)} className="font-bold text-[#5B4BFF]">
              + Add type
            </Text>
          )}
        </View>

        {tab === 'Types' && (
          <View style={soft} className={card}>
            {variants.map(v => (
              <View key={v.id} className="flex-row items-center p-4">
                <View className="w-3.5 h-3.5 mr-3 rounded-full" style={{ backgroundColor: dot(v.color) }} />
                <View className="flex-1">
                  <Text className={`text-[15px] font-bold ${ink}`}>
                    {v.ram}/{v.storage} · {v.color}
                  </Text>
                  <Text className={`text-[13px] ${muted}`}>
                    {v.stock <= 0 ? 'Sold out' : v.stock <= v.stockThreshold ? 'Low stock' : 'Available'}
                  </Text>
                </View>
                <View className="items-end">
                  <Text className={`text-[15px] font-bold ${ink}`}>{rupees(v.price)}</Text>
                  <Text
                    className={`text-xs font-bold ${v.stock <= 0 ? 'text-[#C62828]' : v.stock <= v.stockThreshold ? 'text-[#B86E00]' : 'text-[#1E8E4A]'}`}
                  >
                    {v.stock} left
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
        {tab === 'Offers' ? (
          <Text className={`p-4 ${card} ${muted}`}>{offer ? `${rupees(offer)} off on this phone` : 'No offers'}</Text>
        ) : (
          <View style={soft} className={`px-4 ${card}`}>
            {details.map(([k, v]) => (
              <View key={k} className="flex-row justify-between py-3">
                <Text className={`text-sm ${muted}`}>{k}</Text>
                <Text className={`flex-1 ml-4 text-right text-sm font-bold ${ink}`}>{v}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <View className="flex-row justify-between px-5 pb-4">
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
                ['RAM', 'ram', ['6GB', '8GB', '12GB']],
                ['Storage', 'storage', ['128GB', '256GB', '512GB']],
              ] as const
            ).map(([title, key, options]) => (
              <View key={key} className="mb-3">
                <Text className={`mb-2 text-[13px] font-semibold ${muted}`}>{title}</Text>
                <View className="flex-row justify-between">
                  {options.map(o => (
                    <Pressable
                      key={o}
                      onPress={() => setForm({ ...form, [key]: o })}
                      className={`w-[32%] h-12 rounded-2xl border-2 items-center justify-center bg-white dark:bg-gray-900 ${form[key] === o ? 'border-[#5B4BFF]' : 'border-transparent'}`}
                    >
                      <Text className={`text-sm font-bold ${ink}`}>{o}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
            <View className="flex-row flex-wrap justify-between">
              {(
                [
                  ['Colour', 'color'],
                  ['Price (₹)', 'price'],
                  ['How many?', 'stock'],
                  ['Alert below', 'stockThreshold'],
                ] as const
              ).map(([title, key]) => (
                <View key={key} className="w-[48.5%] mb-3">
                  <Text className={`mb-1 text-[13px] font-semibold ${muted}`}>{title}</Text>
                  <TextInput
                    value={form[key]}
                    onChangeText={v => setForm({ ...form, [key]: key === 'color' ? v : v.replace(/\D/g, '') })}
                    keyboardType={key === 'color' ? 'default' : 'numeric'}
                    className={`h-12 px-3 rounded-2xl bg-white dark:bg-gray-900 ${ink}`}
                  />
                </View>
              ))}
            </View>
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
