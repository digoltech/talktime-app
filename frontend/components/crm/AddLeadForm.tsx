import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlatList, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { LeadSource, PurchaseTimeline } from '@/types/crm/lead.types';

import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import salesService from '@/services/sales.service';
import leadsService from '@/services/crm/leads.service';
import { notifyError, notifySuccess } from '@/lib/toast';
import customersService from '@/services/crm/customers.service';
import { useCrmRouteBase } from '@/components/crm/screens/useCrmRouteBase';

const BUDGET_BUCKETS = [
  { label: 'Under 15K', max: 15000, min: 0 },
  { label: '15–30K', max: 30000, min: 15000 },
  { label: '30–50K', max: 50000, min: 30000 },
  { label: '50K+', max: 200000, min: 50000 },
] as const;

const BUY_WHEN: { label: string; value: PurchaseTimeline }[] = [
  { label: 'Today', value: 'IMMEDIATE' },
  { label: 'This week', value: 'WITHIN_7_DAYS' },
  { label: 'This month', value: 'WITHIN_30_DAYS' },
  { label: 'Just looking', value: 'EXPLORING' },
];

const SOURCES: { label: string; value: LeadSource }[] = [
  { label: 'Walk-in', value: 'WALK_IN_ENTRY' },
  { label: 'WhatsApp', value: 'WHATSAPP_MESSAGE' },
  { label: 'Instagram', value: 'INSTAGRAM_DM' },
  { label: 'Phone call', value: 'PHONE_CALL' },
  { label: 'Friend', value: 'REFERRAL' },
  { label: 'Website', value: 'WEBSITE_FORM' },
];

const CALLBACK_OPTIONS = [
  { hoursFromToday: 18, label: 'Today, 6 PM', offsetDays: 0 },
  { hoursFromToday: 11, label: 'Tomorrow, 11 AM', offsetDays: 1 },
  { hoursFromToday: 11, label: 'In 3 days', offsetDays: 3 },
  { hoursFromToday: 11, label: 'Next week', offsetDays: 7 },
] as const;

const toIsoForOffset = (offsetDays: number, hour: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

export function AddLeadForm({ onSuccessNavigate }: { onSuccessNavigate: () => void }) {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [focused, setFocused] = useState<string | null>('phone');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [wantText, setWantText] = useState('');
  const [budgetIdx, setBudgetIdx] = useState<number>(2);
  const [timeline, setTimeline] = useState<PurchaseTimeline>('WITHIN_7_DAYS');
  const [source, setSource] = useState<LeadSource>('WALK_IN_ENTRY');
  const [callbackLabel, setCallbackLabel] = useState('Tomorrow, 11 AM');
  const [callbackIso, setCallbackIso] = useState(() => toIsoForOffset(1, 11));
  const [saving, setSaving] = useState(false);

  const [phoneModal, setPhoneModal] = useState(false);
  const [phones, setPhones] = useState<{ brand: string; id: number; model: string }[]>([]);
  const [phoneSearch, setPhoneSearch] = useState('');
  const [callbackModal, setCallbackModal] = useState(false);

  const lookupCustomer = async (rawPhone: string) => {
    const clean = rawPhone.replace(/\D/g, '');
    if (!accessToken || clean.length !== 10) return;
    try {
      const res = await customersService.list<any>({ limit: 5, page: 1, search: clean }, { accessToken });
      const list = C.asList(res.data, ['customers', 'items']);
      const exact = list.find((c: any) => String(c.phoneNumber || '').replace(/\D/g, '') === clean);
      if (exact) {
        setCustomerId(Number(exact.id));
        if (!name.trim() && exact.name) setName(String(exact.name));
      } else {
        setCustomerId(null);
      }
    } catch {
      // Ignore lookup failures and allow inline customer creation
    }
  };

  const openDevicePicker = async () => {
    setPhoneModal(true);
    if (!accessToken || phones.length) return;
    try {
      const res = await salesService.get<any>('/newPhones', { params: { limit: 60, page: 1 } }, { accessToken });
      setPhones(C.asList(res.data, ['newPhones', 'phones', 'items']));
    } catch {
      setPhones([]);
    }
  };

  const handleSave = async () => {
    if (!accessToken) return;
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      notifyError('Enter a valid 10-digit mobile number.', { title: 'Invalid mobile' });
      return;
    }
    if (!customerId && !name.trim()) {
      notifyError('Enter customer name.', { title: 'Missing name' });
      return;
    }

    const parts = wantText.trim().split(/\s+/);
    const brand = parts[0] || undefined;
    const model = wantText.trim() || undefined;
    const bucket = BUDGET_BUCKETS[budgetIdx];

    try {
      setSaving(true);
      await leadsService.add(
        {
          brand,
          budgetMax: bucket.max,
          budgetMin: bucket.min,
          budgetNotes: bucket.label,
          ...(customerId
            ? { customerId }
            : {
                customer: {
                  name: name.trim(),
                  phoneNumber: cleanPhone,
                },
              }),
          leadSource: source,
          model,
          nextFollowUp: callbackIso || undefined,
          purchaseTimeline: timeline,
        },
        { accessToken },
      );
      notifySuccess('Lead saved');
      onSuccessNavigate();
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to create lead.' });
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = (k: string) =>
    `h-14 flex-row items-center rounded-[18px] bg-white px-4 dark:bg-gray-900 border-2 ${
      focused === k ? 'border-[#5B4BFF]' : 'border-transparent'
    }`;

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      {/* Top Bar */}
      <View className="flex-row items-center justify-between px-5 py-3.5">
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text className="text-[16px] font-semibold text-[#5B4BFF]">Cancel</Text>
        </Pressable>
        <Text className={`text-[18px] font-extrabold ${C.ink}`}>New lead</Text>
        <Pressable disabled={saving} onPress={() => void handleSave()} hitSlop={10}>
          <Text className={`text-[16px] font-extrabold ${saving ? 'text-[#A59DFF]' : 'text-[#5B4BFF]'}`}>
            {saving ? 'Saving…' : 'Save'}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 44, paddingTop: 6 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Mobile number</Text>
        <View style={C.soft} className={`mb-4 ${inputStyle('phone')}`}>
          <TextInput
            value={phone}
            onChangeText={v => {
              setPhone(v);
              const digits = v.replace(/\D/g, '');
              if (digits.length === 10) void lookupCustomer(digits);
            }}
            onFocus={() => setFocused('phone')}
            onBlur={() => setFocused(null)}
            keyboardType="phone-pad"
            placeholder="99251 18118"
            placeholderTextColor="#9A96AE"
            style={{ minWidth: 0 }}
            className={`mr-2 flex-1 text-[15px] font-semibold ${C.ink}`}
          />
          <Feather name="phone" size={18} color="#5B4BFF" />
        </View>

        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Name</Text>
        <View style={C.soft} className={`mb-4 ${inputStyle('name')}`}>
          <TextInput
            value={name}
            onChangeText={setName}
            onFocus={() => setFocused('name')}
            onBlur={() => setFocused(null)}
            placeholder="Priya Patel"
            placeholderTextColor="#9A96AE"
            style={{ minWidth: 0 }}
            className={`flex-1 text-[15px] font-semibold ${C.ink}`}
          />
        </View>

        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>What do they want?</Text>
        <View style={C.soft} className={`mb-4 ${inputStyle('want')}`}>
          <TextInput
            value={wantText}
            onChangeText={setWantText}
            onFocus={() => setFocused('want')}
            onBlur={() => setFocused(null)}
            placeholder="Vivo V30"
            placeholderTextColor="#9A96AE"
            style={{ minWidth: 0 }}
            className={`mr-2 flex-1 text-[15px] font-semibold ${C.ink}`}
          />
          <Pressable onPress={() => void openDevicePicker()} hitSlop={8}>
            <Feather name="search" size={18} color="#5B4BFF" />
          </Pressable>
        </View>

        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Budget</Text>
        <View className="mb-4 flex-row justify-between">
          {BUDGET_BUCKETS.map((b, idx) => {
            const active = budgetIdx === idx;
            return (
              <Pressable
                key={b.label}
                onPress={() => setBudgetIdx(idx)}
                style={active ? undefined : C.soft}
                className={`h-14 w-[23.5%] items-center justify-center rounded-[18px] bg-white px-1 dark:bg-gray-900 ${
                  active ? 'border-2 border-[#5B4BFF]' : ''
                }`}
              >
                <Text numberOfLines={1} className={`text-[12px] font-extrabold ${C.ink}`}>
                  {b.label}
                </Text>
                {active && (
                  <View className="absolute -right-1 -top-1 h-5 w-5 items-center justify-center rounded-full bg-[#5B4BFF]">
                    <Feather name="check" size={11} color="#FFFFFF" />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>When buying?</Text>
        <View className="mb-4 flex-row justify-between">
          {BUY_WHEN.map(item => {
            const active = timeline === item.value;
            return (
              <Pressable
                key={item.value}
                onPress={() => setTimeline(item.value)}
                style={active ? undefined : C.soft}
                className={`h-14 w-[23.5%] items-center justify-center rounded-[18px] bg-white px-1 dark:bg-gray-900 ${
                  active ? 'border-2 border-[#5B4BFF]' : ''
                }`}
              >
                <Text numberOfLines={2} className={`text-center text-[12px] font-extrabold ${C.ink}`}>
                  {item.label}
                </Text>
                {active && (
                  <View className="absolute -right-1 -top-1 h-5 w-5 items-center justify-center rounded-full bg-[#5B4BFF]">
                    <Feather name="check" size={11} color="#FFFFFF" />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Came from</Text>
        <View className="mb-4 flex-row flex-wrap">
          {SOURCES.map(src => {
            const active = source === src.value;
            return (
              <Pressable
                key={src.value}
                onPress={() => setSource(src.value)}
                style={active ? undefined : C.soft}
                className={`mb-2.5 mr-2 h-10 items-center justify-center rounded-full px-4 ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                }`}
              >
                <Text className={`text-[13px] font-bold ${active ? 'text-white' : C.ink}`}>{src.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Call back on</Text>
        <Pressable
          onPress={() => setCallbackModal(true)}
          style={C.soft}
          className="h-14 flex-row items-center justify-between rounded-[18px] bg-white px-4 dark:bg-gray-900"
        >
          <Text className={`text-[15px] font-semibold ${C.ink}`}>{callbackLabel}</Text>
          <Feather name="calendar" size={18} color="#5B4BFF" />
        </Pressable>
      </ScrollView>

      {/* Phone Stock Picker */}
      <Modal visible={phoneModal} transparent animationType="slide" onRequestClose={() => setPhoneModal(false)}>
        <View className="flex-1 justify-end bg-black/40">
          <View className="max-h-[70%] rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${C.ink}`}>Pick phone model</Text>
              <Pressable onPress={() => setPhoneModal(false)}>
                <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
              </Pressable>
            </View>
            <TextInput
              value={phoneSearch}
              onChangeText={setPhoneSearch}
              placeholder="Filter models..."
              placeholderTextColor="#9A96AE"
              style={{ minWidth: 0 }}
              className={`mb-3 h-11 rounded-2xl bg-[#F6F5FA] px-4 text-[14px] dark:bg-gray-800 ${C.ink}`}
            />
            <FlatList
              data={phones.filter(p =>
                `${p.brand} ${p.model}`.toLowerCase().includes(phoneSearch.trim().toLowerCase()),
              )}
              keyExtractor={item => String(item.id)}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    setWantText(`${item.brand} ${item.model}`.trim());
                    setPhoneModal(false);
                  }}
                  className="mb-2 rounded-2xl bg-[#F6F5FA] px-4 py-3 dark:bg-gray-800"
                >
                  <Text className={`text-[14px] font-bold ${C.ink}`}>
                    {item.brand} {item.model}
                  </Text>
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Callback Date Modal */}
      <Modal visible={callbackModal} transparent animationType="slide" onRequestClose={() => setCallbackModal(false)}>
        <View className="flex-1 justify-end bg-black/40">
          <View className="rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${C.ink}`}>Call back on</Text>
              <Pressable onPress={() => setCallbackModal(false)}>
                <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
              </Pressable>
            </View>
            {CALLBACK_OPTIONS.map(opt => (
              <Pressable
                key={opt.label}
                onPress={() => {
                  setCallbackLabel(opt.label);
                  setCallbackIso(toIsoForOffset(opt.offsetDays, opt.hoursFromToday));
                  setCallbackModal(false);
                }}
                className="mb-2 rounded-2xl bg-[#F6F5FA] px-4 py-3.5 dark:bg-gray-800"
              >
                <Text className={`text-[15px] font-bold ${C.ink}`}>{opt.label}</Text>
              </Pressable>
            ))}
            <Pressable
              onPress={() => {
                setCallbackLabel('No reminder');
                setCallbackIso('');
                setCallbackModal(false);
              }}
              className="rounded-2xl bg-[#FDECEC] px-4 py-3.5"
            >
              <Text className="text-[15px] font-bold text-[#D93025]">Skip reminder</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default function LeadAddScreenWrapper() {
  const router = useRouter();
  const { baseHref } = useCrmRouteBase();
  return <AddLeadForm onSuccessNavigate={() => router.replace(`${baseHref}/leads` as any)} />;
}
