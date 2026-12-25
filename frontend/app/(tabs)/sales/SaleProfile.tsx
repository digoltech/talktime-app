import { Feather } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Image, Linking, Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import * as B from '@/components/sales/billKit';
import salesService from '@/services/sales.service';
import { notifyError, notifySuccess } from '@/lib/toast';

export default function SaleProfile() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken } = useAuth();
  const [sale, setSale] = useState<any>(null);
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState<'cancel' | 'delete' | null>(null);

  const load = useCallback(() => {
    salesService
      .get<any>(`/sales/${id}`, {}, { accessToken })
      .then(res => setSale(res.data.sale))
      .catch(error => notifyError(error, { fallbackMessage: 'Could not load the bill' }));
  }, [accessToken, id]);

  useFocusEffect(
    useCallback(() => {
      setConfirm(null);
      setMenu(false);
      load();
    }, [load]),
  );

  const back = () => router.navigate('/(tabs)/sales');

  if (!sale || String(sale.id) !== String(id)) {
    return <Text className={`p-10 text-center ${B.muted}`}>Loading…</Text>;
  }

  const inventory = sale.inventory ?? {};
  const phoneModel = inventory.newPhone ?? inventory;
  const unit = Number(inventory.price ?? inventory.basePrice ?? 0);
  const total = Number(sale.totalPrice);
  const original = unit * sale.quantity;
  const discount = sale.discount && original > total ? original - total : 0;
  const photo = String(phoneModel.basePhoto ?? inventory.photos?.[0] ?? '');
  const memory = [inventory.ram, inventory.storage]
    .filter(Boolean)
    .map(v => String(v).replace(/\s*GB$/i, ''))
    .join('/');
  const imei = inventory.imei ? String(inventory.imei) : '';
  const itemInfo = [memory, inventory.color, imei && `IMEI ${imei.slice(0, 2)}…${imei.slice(-4)}`]
    .filter(Boolean)
    .join(' · ');
  const title = `${phoneModel.model ?? phoneModel.name ?? sale.inventoryType} × ${sale.quantity}`;
  const cancelled = sale.status === 'CANCELLED';
  const phone = sale.customer?.phoneNumber ?? '';
  const date = new Date(sale.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const billText = `Bill #${sale.id} · ${title} · ${B.rupees(total)} paid by ${B.methodName(sale.paymentMethod)}. Thank you!`;

  const whatsapp = () => Linking.openURL(`https://wa.me/91${phone.slice(-10)}?text=${encodeURIComponent(billText)}`);
  const print = () => {
    if (Platform.OS === 'web') window.print();
    else Share.share({ message: `${sale.store?.name ?? ''}\n${billText}` });
  };

  const cancelBill = async () => {
    if (confirm !== 'cancel') return setConfirm('cancel');
    try {
      await salesService.patch(`/sales/${id}`, { status: 'CANCELLED' }, {}, { accessToken });
      notifySuccess('Bill cancelled', `Bill #${id} was cancelled`);
      setConfirm(null);
      load();
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Could not cancel the bill' });
    }
  };

  const remove = async () => {
    if (confirm !== 'delete') return setConfirm('delete');
    try {
      await salesService.delete(`/sales/${id}`, {}, { accessToken });
      notifySuccess('Bill deleted', `Bill #${id} was deleted`);
      back();
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Could not delete the bill' });
    }
  };

  const details = [
    ['Customer', sale.customer?.name ?? 'Walk-in'],
    ['Mobile', B.mask(phone)],
    ['Sold by', sale.employee?.name],
    ['Store', sale.store?.name],
    ['UPI ID', sale.paymentMethod === 'UPI' ? sale.upiId : null],
  ].filter(row => row[1]);
  const button = 'flex-1 h-[50px] flex-row rounded-full items-center justify-center';

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 14 }}>
        <View className="z-10 flex-row items-center justify-between mb-3.5">
          <B.CircleButton icon="chevron-left" label="Back" onPress={back} />
          <Text className={`text-[17px] font-bold ${B.ink}`}>Bill</Text>
          <B.CircleButton icon="more-horizontal" label="More" onPress={() => setMenu(m => !m)} />
          {menu && (
            <Pressable
              onPress={remove}
              style={B.soft}
              className="absolute right-0 top-11 px-4 h-11 flex-row items-center rounded-2xl bg-white dark:bg-gray-800"
            >
              <Feather name="trash-2" size={16} color="#C62828" />
              <Text className="ml-2 font-bold text-[#C62828]">
                {confirm === 'delete' ? 'Tap to confirm' : 'Delete bill'}
              </Text>
            </Pressable>
          )}
        </View>

        <View style={B.soft} className={`items-center py-[18px] ${B.card}`}>
          <Text className={`text-[13px] ${B.muted}`}>
            #{sale.id} · {date}, {B.time(sale.createdAt)}
          </Text>
          <Text className={`mt-0.5 text-[33px] font-extrabold ${B.ink}`}>{B.rupees(total)}</Text>
          <View
            className={`mt-2 flex-row items-center h-6 px-2.5 rounded-full ${cancelled ? 'bg-[#FDECEC]' : 'bg-[#E7F5EC]'}`}
          >
            <View className={`w-1.5 h-1.5 mr-1.5 rounded-full ${cancelled ? 'bg-[#C62828]' : 'bg-[#1E8E4A]'}`} />
            <Text className={`text-xs font-bold ${cancelled ? 'text-[#C62828]' : 'text-[#1E8E4A]'}`}>
              {cancelled ? 'Cancelled' : `Paid by ${B.methodName(sale.paymentMethod)}`}
            </Text>
          </View>
        </View>

        <Text className={`mt-4 mb-2.5 text-[19px] font-extrabold ${B.ink}`}>Items</Text>
        <View style={B.soft} className={B.card}>
          <View className="flex-row items-center px-3.5 py-[11px]">
            <View className="w-11 h-11 rounded-2xl overflow-hidden items-center justify-center bg-[#F1F0F7] dark:bg-gray-800">
              {photo.startsWith('http') ? (
                <Image source={{ uri: photo }} className="w-11 h-11" resizeMode="contain" />
              ) : (
                <Feather name="smartphone" size={20} color="#15121F" />
              )}
            </View>
            <View className="flex-1 min-w-0 mx-3">
              <Text numberOfLines={1} className={`text-[15px] font-bold ${B.ink}`}>
                {title}
              </Text>
              {!!itemInfo && (
                <Text numberOfLines={1} className={`text-[13px] ${B.muted}`}>
                  {itemInfo}
                </Text>
              )}
            </View>
            <Text className={`text-sm font-bold ${B.ink}`}>{B.rupees(discount ? original : total)}</Text>
          </View>
          {discount > 0 && (
            <View className={`flex-row items-center px-3.5 py-[11px] ${B.line}`}>
              <View className="w-10 h-10 mr-3 rounded-full items-center justify-center bg-[#E7F5EC]">
                <Feather name="tag" size={18} color="#1E8E4A" />
              </View>
              <View className="flex-1">
                <Text className={`text-[15px] font-bold ${B.ink}`}>Discount</Text>
                <Text className={`text-[13px] ${B.muted}`}>Applied on this bill</Text>
              </View>
              <Text className="text-sm font-bold text-[#1E8E4A]">− {B.rupees(discount)}</Text>
            </View>
          )}
        </View>

        <View style={B.soft} className={`mt-3.5 px-4 py-1.5 ${B.card}`}>
          {details.map(([label, value], i) => (
            <View key={label} className={`flex-row justify-between py-[10px] ${i ? B.line : ''}`}>
              <Text className={`text-sm ${B.muted}`}>{label}</Text>
              <Text className={`text-sm font-bold ${B.ink}`}>{value}</Text>
            </View>
          ))}
        </View>

        <View className="flex-row mt-3.5" style={{ gap: 10 }}>
          <Pressable onPress={phone ? whatsapp : undefined} className={`${button} bg-[#EEECFF] dark:bg-gray-800`}>
            <Feather name="message-circle" size={18} color="#5B4BFF" />
            <Text className="ml-2 font-bold text-[#5B4BFF]">WhatsApp</Text>
          </Pressable>
          <Pressable onPress={print} className={`${button} bg-[#EEECFF] dark:bg-gray-800`}>
            <Feather name="printer" size={18} color="#5B4BFF" />
            <Text className="ml-2 font-bold text-[#5B4BFF]">Print</Text>
          </Pressable>
        </View>
        {!cancelled && (
          <View className="flex-row mt-2.5" style={{ gap: 10 }}>
            <Pressable
              onPress={() => router.push(`/(tabs)/sales/EditSale?id=${id}`)}
              style={B.soft}
              className={`${button} bg-white dark:bg-gray-900`}
            >
              <Feather name="edit-2" size={17} color="#15121F" />
              <Text className={`ml-2 font-bold ${B.ink}`}>Edit</Text>
            </Pressable>
            <Pressable onPress={cancelBill} className={`${button} bg-[#FDECEC]`}>
              <Feather name="x" size={18} color="#C62828" />
              <Text className="ml-2 font-bold text-[#C62828]">
                {confirm === 'cancel' ? 'Tap to confirm' : 'Cancel bill'}
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
