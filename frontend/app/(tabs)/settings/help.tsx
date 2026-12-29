import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { notifyInfo } from '@/lib/toast';
import * as M from '@/components/more/moreKit';

const FAQS = [
  { a: 'Tap + at the bottom, pick customer, scan or select phones, and confirm payment.', q: 'How to make a bill' },
  {
    a: 'Go to More → Old phones → +, enter IMEI & 6 photos, then wait for manager pricing.',
    q: 'How to buy an old phone',
  },
  {
    a: 'Your manager or owner reviews the discount request from Home → Approve now.',
    q: 'Why is my discount waiting?',
  },
  {
    a: 'Open Bills, select the bill, tap Edit, and update the customer mobile number.',
    q: 'Bill sent on wrong number',
  },
];

export default function HelpScreen() {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [search, setSearch] = useState('');
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return FAQS;
    return FAQS.filter(f => `${f.q} ${f.a}`.toLowerCase().includes(q));
  }, [search]);

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <M.MoreHeader isDark={isDark} onBack={() => router.back()} title="Help" />

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40, paddingTop: 4 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={M.soft} className="mb-4 h-12 flex-row items-center rounded-full bg-white px-4 dark:bg-gray-900">
          <Feather name="search" size={18} color="#6B6780" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search help"
            placeholderTextColor="#9CA3AF"
            style={{ minWidth: 0 }}
            className={`ml-3 flex-1 text-[15px] ${M.ink}`}
          />
          <Pressable onPress={() => notifyInfo('Voice search coming soon.')}>
            <Feather name="mic" size={18} color="#5B4BFF" />
          </Pressable>
        </View>

        <View className="mb-5 flex-row justify-between">
          <Pressable
            onPress={() => void Linking.openURL('https://wa.me/')}
            style={M.soft}
            className="w-[48.5%] rounded-[22px] bg-white p-4 dark:bg-gray-900"
          >
            <View className="mb-3 h-10 w-10 items-center justify-center rounded-full bg-[#E8F8EE]">
              <Feather name="message-circle" size={18} color="#15803D" />
            </View>
            <Text className={`text-[15px] font-bold ${M.ink}`}>WhatsApp us</Text>
          </Pressable>
          <Pressable
            onPress={() => void Linking.openURL('tel:+910000000000')}
            style={M.soft}
            className="w-[48.5%] rounded-[22px] bg-white p-4 dark:bg-gray-900"
          >
            <View className="mb-3 h-10 w-10 items-center justify-center rounded-full bg-[#EEECFF]">
              <Feather name="phone" size={18} color="#5B4BFF" />
            </View>
            <Text className={`text-[15px] font-bold ${M.ink}`}>Call support</Text>
          </Pressable>
        </View>

        <Text className={`mb-3 text-[18px] font-extrabold ${M.ink}`}>Common questions</Text>
        <View style={M.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
          {filtered.map((item, idx) => (
            <Pressable
              key={item.q}
              onPress={() => setOpenIdx(openIdx === idx ? null : idx)}
              className={`px-4 py-4 ${idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''}`}
            >
              <View className="flex-row items-center">
                <View className="mr-3 h-9 w-9 items-center justify-center rounded-full bg-[#F3F2F8] dark:bg-gray-800">
                  <Feather name="help-circle" size={17} color={isDark ? '#D1D5DB' : '#15121F'} />
                </View>
                <Text className={`mr-2 flex-1 text-[15px] font-bold ${M.ink}`}>{item.q}</Text>
                <Feather name={openIdx === idx ? 'chevron-down' : 'chevron-right'} size={16} color="#C3C0D0" />
              </View>
              {openIdx === idx && <Text className={`mt-2.5 ml-12 text-[13px] leading-5 ${M.muted}`}>{item.a}</Text>}
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
