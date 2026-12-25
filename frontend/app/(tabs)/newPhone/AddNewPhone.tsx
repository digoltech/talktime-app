import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { ink, muted, soft } from '@/components/stock/kit';
import newPhoneService from '@/services/newPhone.service';
import { StoreSelector } from '@/components/common/StoreSelector';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';

type Type = { color: string; price: string; ram: string; stock: string; stockThreshold: string; storage: string };
const blank: Type = { color: '', price: '', ram: '8GB', stock: '', stockThreshold: '2', storage: '128GB' };
const brands = ['Samsung', 'Apple', 'Xiaomi', 'Vivo', 'Oppo', 'More'];

function Choice({ on, onPress, title, width }: { on: boolean; onPress: () => void; title: string; width: string }) {
  return (
    <Pressable
      onPress={onPress}
      style={soft}
      className={`${width} h-12 mb-2 rounded-2xl border-2 items-center justify-center bg-white dark:bg-gray-900 ${on ? 'border-[#5B4BFF]' : 'border-transparent'}`}
    >
      <Text className={`text-sm font-bold ${ink}`}>{title}</Text>
      {on && (
        <View className="absolute -top-2 -right-1 w-[18px] h-[18px] rounded-full items-center justify-center bg-[#5B4BFF]">
          <Feather name="check" size={12} color="#FFFFFF" />
        </View>
      )}
    </Pressable>
  );
}

function Field({ label, ...rest }: React.ComponentProps<typeof TextInput> & { label: string }) {
  return (
    <View className="w-full mb-3">
      <Text className={`mb-2 text-[13px] font-semibold ${muted}`}>{label}</Text>
      <TextInput {...rest} className={`h-12 px-4 rounded-2xl bg-white dark:bg-gray-900 text-[15px] ${ink}`} />
    </View>
  );
}

export default function AddNewPhone() {
  const router = useRouter();
  const { accessToken, role, storeId } = useAuth();
  const [store, setStore] = useState('');
  const [brand, setBrand] = useState('Samsung');
  const [other, setOther] = useState('');
  const [model, setModel] = useState('');
  const [link, setLink] = useState('');
  const [types, setTypes] = useState<Type[]>([blank]);
  const [saving, setSaving] = useState(false);

  const set = (i: number, key: keyof Type, value: string) =>
    setTypes(list => list.map((t, n) => (n === i ? { ...t, [key]: value } : t)));

  const save = async () => {
    const name = brand === 'More' ? other.trim() : brand;
    const shop = Number(role === 'ADMIN' ? store : storeId);
    if (!name || !model.trim()) return notifyError('Enter brand and model name');
    if (!shop) return notifyError('Select a store');
    if (types.some(t => !t.color.trim() || !(Number(t.price) > 0) || t.stock === '')) {
      return notifyError('Enter colour, price and quantity for every type');
    }
    setSaving(true);
    try {
      const [base, ...more] = types;
      await newPhoneService.add(
        {
          baseColor: base.color.trim(),
          basePrice: Number(base.price),
          baseRam: base.ram,
          baseStorage: base.storage,
          baseVariantStock: Number(base.stock),
          brand: name,
          model: model.trim(),
          phoneLink: link.trim() || undefined,
          storeId: shop,
          totalStock: types.reduce((sum, t) => sum + Number(t.stock), 0),
          variants: more.length
            ? more.map(t => ({
                color: t.color.trim(),
                price: Number(t.price),
                ram: t.ram,
                stock: Number(t.stock),
                stockThreshold: Number(t.stockThreshold || 0),
                storage: t.storage,
              }))
            : undefined,
        } as any,
        undefined,
        { accessToken },
      );
      notifySuccess('Phone added', `${name} ${model}`);
      router.replace('/(tabs)/newPhone');
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Could not add the phone' });
    } finally {
      setSaving(false);
    }
  };

  const heading = `mb-2 text-[13px] font-semibold ${muted}`;

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between mb-5">
          <Text onPress={() => router.back()} className="text-[15px] font-bold text-[#5B4BFF]">
            Cancel
          </Text>
          <Text className={`text-base font-bold ${ink}`}>Add phone</Text>
          <Text onPress={saving ? undefined : save} className="text-[15px] font-bold text-[#5B4BFF]">
            {saving ? 'Saving…' : 'Save'}
          </Text>
        </View>

        <View className="flex-row items-center mb-4">
          <Pressable
            accessibilityLabel="Photo"
            onPress={() => notifyInfo('Coming soon', 'Photo upload is not available yet')}
            style={soft}
            className="w-20 h-20 mr-3 rounded-3xl items-center justify-center bg-white dark:bg-gray-900"
          >
            <Image
              source={require('@/assets/images/phone-placeholder.png')}
              style={{ height: 56, width: 56 }}
              resizeMode="contain"
            />
          </Pressable>
          <Text className={`flex-1 text-[13px] ${muted}`}>Photo upload is coming soon. A sample picture is shown.</Text>
        </View>

        {role === 'ADMIN' && (
          <View className="mb-3">
            <Text className={heading}>Store</Text>
            <StoreSelector selectedStoreId={store} onSelectStore={setStore} />
          </View>
        )}
        <Text className={heading}>Brand</Text>
        <View className="flex-row flex-wrap justify-between">
          {brands.map(b => (
            <Choice key={b} title={b} width="w-[31.5%]" on={brand === b} onPress={() => setBrand(b)} />
          ))}
        </View>
        {brand === 'More' && <Field label="Brand name" value={other} onChangeText={setOther} />}
        <Field label="Model name" value={model} onChangeText={setModel} placeholder="Galaxy A35 5G" />
        <Field label="Phone link (optional)" value={link} onChangeText={setLink} autoCapitalize="none" />

        {types.map((t, i) => (
          <View key={i}>
            {i > 0 && (
              <Text
                onPress={() => setTypes(list => list.filter((_, n) => n !== i))}
                className="mb-2 text-right font-bold text-[#C62828]"
              >
                Remove
              </Text>
            )}
            <Text className={heading}>RAM</Text>
            <View className="flex-row justify-between">
              {['4GB', '6GB', '8GB', '12GB'].map(o => (
                <Choice key={o} title={o} width="w-[23.5%]" on={t.ram === o} onPress={() => set(i, 'ram', o)} />
              ))}
            </View>
            <Text className={heading}>Storage</Text>
            <View className="flex-row justify-between">
              {['64GB', '128GB', '256GB', '512GB'].map(o => (
                <Choice key={o} title={o} width="w-[23.5%]" on={t.storage === o} onPress={() => set(i, 'storage', o)} />
              ))}
            </View>
            <View className="flex-row flex-wrap justify-between">
              {(
                [
                  ['color', 'Colour'],
                  ['price', 'Price (₹)'],
                  ['stock', 'How many?'],
                  ['stockThreshold', 'Alert when below'],
                ] as const
              ).map(([key, label]) => (
                <View key={key} className="w-[48.5%]">
                  <Field
                    label={label}
                    value={t[key]}
                    keyboardType={key === 'color' ? 'default' : 'numeric'}
                    onChangeText={v => set(i, key, key === 'color' ? v : v.replace(/\D/g, ''))}
                  />
                </View>
              ))}
            </View>
          </View>
        ))}
        <Text onPress={() => setTypes(list => [...list, blank])} className="py-3 text-center font-bold text-[#5B4BFF]">
          + Add more colours / sizes
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
