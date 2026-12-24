import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import salesService from '@/services/sales.service';
import { useSaleForm } from '@/context/SaleFormContext';
import { AddCustomerModal } from '@/components/sale/AddCustomerModal';

const soft = { boxShadow: '0px 6px 20px rgba(21, 18, 31, 0.07)' };
const ink = 'text-[#15121F] dark:text-white';
const muted = 'text-[#6B6780] dark:text-gray-400';
const card = 'rounded-3xl bg-white dark:bg-gray-900';
const mask = (p = '') => `${p.slice(0, 2)}XXX XX${p.slice(-3)}`;

export default function CustomerSelectionStep() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { setFormData } = useSaleForm();
  const { colorScheme } = useColorScheme();
  const [search, setSearch] = useState('');
  const [customers, setCustomers] = useState<any[]>([]);
  const [modal, setModal] = useState(false);

  useEffect(() => {
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const res = await salesService.get<any>(
          '/customers',
          { params: { limit: 5, search: search || undefined } },
          { accessToken },
        );
        if (!stale) setCustomers(res.data.data ?? []);
      } catch {
        if (!stale) setCustomers([]);
      }
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [accessToken, search]);

  const pick = (id: string) => {
    setFormData({ customerId: id });
    router.push('/sales/add/InventorySelectionStep');
  };

  const row = (key: string, badge: React.ReactNode, title: string, sub: string, onPress: () => void) => (
    <Pressable key={key} onPress={onPress} className="flex-row items-center p-4">
      <View className="w-10 h-10 mr-3 rounded-full items-center justify-center bg-[#5B4BFF1A]">{badge}</View>
      <View className="flex-1">
        <Text className={`text-[15px] font-bold ${ink}`}>{title}</Text>
        <Text className={`text-[13px] ${muted}`}>{sub}</Text>
      </View>
      <Feather name="chevron-right" size={18} color="#C3C0D0" />
    </Pressable>
  );

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between">
          <Text onPress={() => router.replace('/(tabs)/sales')} className="w-14 text-[15px] font-bold text-[#5B4BFF]">
            Cancel
          </Text>
          <Text className={`text-base font-bold ${ink}`}>New bill</Text>
          <Text className={`w-14 text-right font-bold ${muted}`}>1 / 3</Text>
        </View>
        <View className="flex-row justify-between my-4">
          {[1, 2, 3].map(step => (
            <View key={step} className={`w-[32%] h-1 rounded-full ${step === 1 ? 'bg-[#5B4BFF]' : 'bg-[#E3E1EC]'}`} />
          ))}
        </View>
        <Text className={`mb-4 text-2xl font-extrabold ${ink}`}>Who is buying?</Text>
        <View style={soft} className="h-12 flex-row items-center px-4 mb-4 rounded-full bg-white dark:bg-gray-900">
          <Feather name="search" size={19} color="#6B6780" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Type mobile number or name"
            placeholderTextColor="#8A869E"
            className={`flex-1 ml-3 text-[15px] ${ink}`}
          />
        </View>
        <View style={soft} className={card}>
          {row(
            'new',
            <Feather name="plus" size={20} color="#5B4BFF" />,
            'New customer',
            'Add name and number in 10 seconds',
            () => setModal(true),
          )}
        </View>

        <Text className={`mt-5 mb-3 text-xl font-extrabold ${ink}`}>{search ? 'Results' : 'Recent'}</Text>
        <View style={soft} className={card}>
          {!customers.length && <Text className={`p-4 ${muted}`}>No customers found</Text>}
          {customers.map(c =>
            row(
              String(c.id),
              <Text className="font-bold text-[#5B4BFF]">
                {String(c.name ?? '')
                  .split(' ')
                  .map(w => w[0])
                  .slice(0, 2)
                  .join('')}
              </Text>,
              c.name,
              mask(c.phoneNumber),
              () => pick(String(c.id)),
            ),
          )}
        </View>
      </ScrollView>
      <AddCustomerModal
        isDark={colorScheme === 'dark'}
        visible={modal}
        onClose={() => setModal(false)}
        onCustomerAdded={id => {
          setModal(false);
          pick(id);
        }}
      />
    </SafeAreaView>
  );
}
