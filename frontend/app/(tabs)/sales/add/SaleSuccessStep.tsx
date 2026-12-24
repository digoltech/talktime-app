import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Linking, Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { useSaleForm } from '@/context/SaleFormContext';

const soft = { boxShadow: '0px 6px 20px rgba(21, 18, 31, 0.07)' };
const ink = 'text-[#15121F] dark:text-white';
const half = 'w-[48.5%] h-[50px] rounded-full items-center justify-center bg-white dark:bg-gray-900';

export default function SaleSuccessScreen() {
  const router = useRouter();
  const { role } = useAuth();
  const { resetForm } = useSaleForm();
  const bill = useLocalSearchParams<Record<string, string>>();
  const total = `₹${Number(bill.total || 0).toLocaleString('en-IN')}`;
  const by = bill.method === 'UPI' ? 'UPI' : bill.method === 'CARD' ? 'card' : 'cash';
  const rows = [
    ['Bill no.', bill.billNo],
    ['Customer', bill.name],
    ['Phone', bill.phone],
    ['Stock', bill.stock],
  ].filter(row => row[1]);
  const text = [`${total} received by ${by}`, ...rows.slice(0, 3).map(([k, v]) => `${k}: ${v}`)].join('\n');

  const whatsapp = () =>
    Linking.openURL(`https://wa.me/91${String(bill.mobile).slice(-10)}?text=${encodeURIComponent(text)}`);
  // Web opens the print dialog; phones open the share sheet
  const print = () => (Platform.OS === 'web' ? window.print() : Share.share({ message: text }));
  const goHome = () => {
    const home: Href =
      role === 'ADMIN'
        ? '/(tabs)/admin-home'
        : role === 'STORE_MANAGER'
          ? '/(tabs)/manager-home'
          : '/(tabs)/employee-home';
    resetForm();
    // Remove the New bill screens first, so Back never returns to this page
    router.dismissTo('/(tabs)/sales');
    router.replace(home);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 68 }}>
        <View className="items-center">
          <View
            style={{ boxShadow: '0px 10px 30px rgba(52, 199, 89, 0.35)' }}
            className="w-[88px] h-[88px] mb-4 rounded-full items-center justify-center bg-[#34C759]"
          >
            <Feather name="check" size={46} color="#FFFFFF" />
          </View>
          <Text className={`text-[28px] font-extrabold ${ink}`}>Bill created</Text>
          <Text className="mt-1 mb-4 text-[15px] text-[#6B6780]">
            {total} received by {by}
          </Text>
        </View>
        <View style={soft} className="px-4 py-2 rounded-3xl bg-white dark:bg-gray-900">
          {rows.map(([label, value], i) => (
            <View
              key={label}
              className={`flex-row justify-between py-3 ${i ? 'border-t border-[#F0EFF5] dark:border-gray-800' : ''}`}
            >
              <Text className="text-sm font-semibold text-[#6B6780]">{label}</Text>
              <Text className={`flex-1 ml-4 text-right text-sm font-bold ${ink}`}>{value}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={{ padding: 20 }}>
        <Pressable
          onPress={whatsapp}
          style={{ boxShadow: '0px 8px 20px rgba(91, 75, 255, 0.3)' }}
          className="h-[52px] mb-2.5 flex-row rounded-full items-center justify-center bg-[#5B4BFF]"
        >
          <Feather name="message-circle" size={18} color="#FFFFFF" />
          <Text className="ml-2 text-base font-bold text-white">Send bill on WhatsApp</Text>
        </Pressable>
        <View className="flex-row justify-between">
          <Pressable onPress={print} style={soft} className={half}>
            <Text className={`font-bold ${ink}`}>Print</Text>
          </Pressable>
          <Pressable onPress={goHome} style={soft} className={half}>
            <Text className={`font-bold ${ink}`}>Go home</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
