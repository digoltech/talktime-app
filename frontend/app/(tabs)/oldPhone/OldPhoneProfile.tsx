import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';

import { notifyError } from '@/lib/toast';
import api from '@/services/oldPhone.service';
import { useAuth } from '@/context/AuthContext';
import { AddPricingModal } from '@/components/oldPhone/AddPricingModal';
import { circle, ink, muted, rupees, soft } from '@/components/stock/kit';
import { AddPurchaseModal } from '@/components/oldPhone/AddPurchaseModal';

/* "screenCondition" -> "Screen condition" */
const nice = (key: string) =>
  key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, c => c.toUpperCase())
    .replace(/_/g, ' ');
const text = (v: any): string => {
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.map(text).filter(Boolean).join(', ');
  if (v && typeof v === 'object') {
    return Object.entries(v)
      .map(([k, x]) => `${nice(k)}: ${text(x)}`)
      .join(', ');
  }
  return v == null ? '' : String(v);
};

export default function OldPhoneProfile() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken } = useAuth();
  const isDark = useColorScheme().colorScheme === 'dark';
  const [phone, setPhone] = useState<any>(null);
  const [tab, setTab] = useState('Details');
  const [pricing, setPricing] = useState(false);
  const [purchase, setPurchase] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .get<any>(`/oldPhones/${id}`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then(res => setPhone(res.data.oldPhone))
      .catch(error => notifyError(error, { fallbackMessage: 'Failed to load phone details.' }));
  }, [accessToken, id]);
  useFocusEffect(load);

  if (!phone || String(phone.id) !== String(id)) {
    return <Text className={`p-10 text-center ${muted}`}>Loading…</Text>;
  }

  const pending = phone.purchaseStatus === 'PENDING';
  const priced = Number(phone.pricingMin) > 0 && Number(phone.pricingMax) > 0;
  const date = (v?: string) => (v ? new Date(v).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '');
  const rows: Record<string, [string, any][]> = {
    Checks: [phone.cashifyForm1, phone.cashifyForm2, phone.cashifyForm3, phone.cashifyForm4, phone.accessories]
      .filter(v => v && typeof v === 'object')
      .flatMap(form => Object.entries(form).map(([k, v]) => [nice(k), text(v)] as [string, any])),
    Details: [
      ['Brand', phone.brand],
      ['Model', phone.model],
      ['Type', `${phone.ram}/${phone.storage} · ${phone.color}`],
      ['IMEI', phone.imei],
      ['Condition', phone.condition],
      ['Final price', Number(phone.finalPurchasePrice) > 0 && rupees(phone.finalPurchasePrice)],
      ['Price range', priced && `${rupees(phone.pricingMin)} – ${rupees(phone.pricingMax)}`],
      ['Purchase status', phone.purchaseStatus],
      ['Purchased', phone.isPurchased ? 'Yes' : 'No'],
      ['Purchased on', date(phone.purchasedAt)],
      ['Store', phone.store?.name],
      ['Customer', phone.customer?.name],
      ['Added by', phone.addedBy?.name],
      ['Bought by', phone.boughtBy?.name],
      ['Comment', phone.comment],
    ],
  };
  const images: string[] = [...(phone.photos ?? []), phone.purchaseReceipt, phone.paymentProof]
    .flat()
    .filter((u: any) => typeof u === 'string' && /^(http|data:|file:)/.test(u));
  const pill = 'h-[52px] flex-row rounded-full items-center justify-center';

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <View className="flex-row justify-between mb-3">
          <Pressable accessibilityLabel="Go back" onPress={() => router.back()} style={soft} className={circle}>
            <Feather name="chevron-left" size={22} color="#15121F" />
          </Pressable>
          <Pressable
            accessibilityLabel="Edit phone"
            onPress={() => router.push(`/(tabs)/oldPhone/EditOldPhone?id=${id}`)}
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
            <Text className="mt-1 self-start px-2 py-1 rounded-full text-xs font-bold text-[#5B4BFF] bg-[#EEECFF]">
              {phone.purchaseStatus}
            </Text>
          </View>
        </View>

        <View className="flex-row justify-between mb-3">
          {['Details', 'Checks', 'Photos'].map(t => (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              className={`w-[32%] h-10 rounded-full items-center justify-center ${tab === t ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'}`}
            >
              <Text className={`text-[13px] font-bold ${tab === t ? 'text-white' : ink}`}>{t}</Text>
            </Pressable>
          ))}
        </View>

        {tab === 'Photos' ? (
          <View className="flex-row flex-wrap">
            {!images.length && <Text className={muted}>No photos added</Text>}
            {images.map((uri, i) => (
              <Pressable key={i} onPress={() => setPreview(uri)} className="w-[31%] h-28 mr-[2%] mb-2">
                <Image source={{ uri }} className="w-full h-full rounded-2xl" />
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={soft} className="px-4 rounded-3xl bg-white dark:bg-gray-900">
            {!rows[tab].length && <Text className={`py-3 ${muted}`}>Nothing added</Text>}
            {rows[tab].map(([k, v], i) => (
              <View key={`${k}-${i}`} className="flex-row justify-between py-3">
                <Text className={`text-sm ${muted}`}>{k}</Text>
                <Text className={`flex-1 ml-4 text-right text-sm font-bold ${ink}`}>{v || 'Not added'}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {pending && (
        <View className="flex-row justify-between px-5 pb-4">
          <Pressable onPress={() => setPricing(true)} className={`w-[46%] bg-[#EEECFF] ${pill}`}>
            <Text className="font-bold text-[#5B4BFF]">{priced ? 'Update pricing' : 'Add pricing'}</Text>
          </Pressable>
          <Pressable onPress={() => setPurchase(true)} className={`w-[51%] bg-[#5B4BFF] ${pill}`}>
            <Feather name="check" size={18} color="#FFFFFF" />
            <Text className="ml-2 font-bold text-white">Finalize purchase</Text>
          </Pressable>
        </View>
      )}

      <AddPricingModal
        visible={pricing}
        onClose={() => setPricing(false)}
        phoneId={phone.id}
        phoneName={`${phone.brand} ${phone.model}`}
        onSuccess={load}
        isDark={isDark}
      />
      <AddPurchaseModal
        visible={purchase}
        onClose={() => setPurchase(false)}
        phoneId={phone.id}
        phoneName={`${phone.brand} ${phone.model}`}
        pricingMin={phone.pricingMin}
        pricingMax={phone.pricingMax}
        onSuccess={() => {
          setPurchase(false);
          router.back();
        }}
        isDark={isDark}
      />
      <Modal visible={!!preview} transparent onRequestClose={() => setPreview(null)}>
        <Pressable className="flex-1 bg-black/90" onPress={() => setPreview(null)}>
          {!!preview && <Image source={{ uri: preview }} className="flex-1" resizeMode="contain" />}
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
