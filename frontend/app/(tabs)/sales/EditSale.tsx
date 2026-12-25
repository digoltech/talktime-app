import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import * as B from '@/components/sales/billKit';
import salesService from '@/services/sales.service';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';

const box =
  'min-h-[48px] px-3.5 mb-3.5 rounded-2xl bg-white dark:bg-gray-900 border border-[#EEEDF5] dark:border-gray-800 text-[15px] text-[#15121F] dark:text-white';
const label = 'mb-1.5 text-[13px] font-semibold text-[#6B6780]';
const methods = [
  { icon: 'cash', name: 'Cash', value: 'CASH' },
  { icon: 'qrcode', name: 'UPI', value: 'UPI' },
  { icon: 'credit-card-outline', name: 'Card', value: 'CARD' },
] as const;
const cardFields = [
  ['cardType', 'Card type'],
  ['cardBank', 'Bank'],
  ['cardHolderName', 'Card holder name'],
  ['cardNumber', 'Card number (12 digits)'],
  ['expiryDate', 'Expiry (MM/YY)'],
  ['cvv', 'CVV'],
] as const;

export default function EditSale() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken } = useAuth();
  const [sale, setSale] = useState<any>(null);
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);
  const [reason, setReason] = useState('');
  const back = () => router.navigate(`/(tabs)/sales/SaleProfile?id=${id}`);

  useEffect(() => {
    salesService
      .get<any>(`/sales/${id}`, {}, { accessToken })
      .then(({ data }) => {
        setReason('');
        setSale(data.sale);
        setForm({
          ...data.sale.cardDetails,
          paymentMethod: data.sale.paymentMethod,
          upiId: data.sale.upiId ?? '',
        });
      })
      .catch(error => notifyError(error, { fallbackMessage: 'Could not load the bill' }));
  }, [accessToken, id]);

  const set = (key: string, value: string) => setForm((f: any) => ({ ...f, [key]: value }));
  const method = form.paymentMethod;
  const newCard = method === 'CARD' && !sale?.cardDetails;

  const save = async () => {
    if (method === 'UPI' && !form.upiId) return notifyError('UPI ID is required');
    if (newCard && (cardFields.some(([key]) => !form[key]) || !/^\d{12}$/.test(form.cardNumber))) {
      return notifyError('Fill all card fields. Card number must be 12 digits.');
    }
    const changed = method !== sale.paymentMethod || (method === 'UPI' && form.upiId !== sale.upiId) || newCard;
    if (!changed) return back();
    if (!reason.trim()) return notifyError('Write why you are changing it');
    setSaving(true);
    try {
      // Only the payment is sent. Sending quantity or discount makes the server recalculate the price
      const body: Record<string, unknown> = { paymentMethod: method };
      if (method === 'UPI') body.upiId = form.upiId;
      if (newCard) {
        body.cardDetails = Object.fromEntries(cardFields.map(([key]) => [key, form[key]]));
      }
      await salesService.patch(`/sales/${id}`, body, {}, { accessToken });
      // History entry: the manager can see who changed what, and the list shows "Edited"
      await salesService
        .post(
          '/activities',
          {
            activityType: 'BILL_EDITED',
            customerId: sale.customer?.id,
            description:
              `Payment ${B.methodName(sale.paymentMethod)} to ${B.methodName(method)}. ${reason.trim()}`.slice(0, 500),
            entity: 'Sale',
            entityId: sale.id,
          },
          {},
          { accessToken },
        )
        .catch(() => notifyError('Bill saved, but the reason was not added to history'));
      notifySuccess('Bill updated', 'Your changes were saved');
      back();
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Could not update the bill' });
    } finally {
      setSaving(false);
    }
  };

  const fixed = () => notifyInfo('Not available yet', 'The server does not allow changing this on a saved bill');

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 18 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between h-10 mb-3">
          <Text onPress={back} className="w-16 text-[15px] font-bold text-[#5B4BFF]">
            Cancel
          </Text>
          <Text className={`text-[17px] font-bold ${B.ink}`}>Edit bill</Text>
          <Text
            onPress={sale && !saving ? save : undefined}
            className="w-16 text-right text-[15px] font-bold text-[#5B4BFF]"
          >
            {saving ? 'Saving…' : 'Save'}
          </Text>
        </View>
        {!!sale && String(sale.id) === String(id) && (
          <>
            <View style={B.soft} className={`flex-row items-center p-3.5 mb-4 ${B.card}`}>
              <View className="w-9 h-9 mr-3 rounded-full items-center justify-center bg-[#FFF2E2]">
                <Feather name="info" size={18} color="#B86E00" />
              </View>
              <Text className={`flex-1 text-[13px] leading-[18px] ${B.muted}`}>
                Changes are saved in the history. Manager can see who changed what.
              </Text>
            </View>

            <Text className={label}>Customer</Text>
            <Pressable onPress={fixed} className={`flex-row items-center justify-between ${box}`}>
              <Text className={`text-[15px] ${B.ink}`}>{sale.customer?.name ?? 'Walk-in'}</Text>
              <Feather name="chevron-right" size={20} color="#5B4BFF" />
            </Pressable>
            <Text className={label}>Sale price</Text>
            <Pressable onPress={fixed} className={`justify-center ${box}`}>
              <Text className={`text-[15px] ${B.ink}`}>{B.rupees(sale.totalPrice)}</Text>
            </Pressable>

            <Text className={label}>Payment</Text>
            <View className="flex-row justify-between mb-3.5">
              {methods.map(m => {
                const on = method === m.value;
                return (
                  <Pressable
                    key={m.value}
                    onPress={() => set('paymentMethod', m.value)}
                    style={B.soft}
                    className={`w-[31.5%] h-[76px] items-center justify-center rounded-[18px] border-2 bg-white dark:bg-gray-900 ${on ? 'border-[#5B4BFF]' : 'border-transparent'}`}
                  >
                    {on && (
                      <View className="absolute top-1.5 right-1.5 w-[18px] h-[18px] rounded-full items-center justify-center bg-[#5B4BFF]">
                        <Feather name="check" size={11} color="#FFFFFF" />
                      </View>
                    )}
                    <MaterialCommunityIcons name={m.icon} size={22} color={on ? '#5B4BFF' : '#15121F'} />
                    <Text className={`mt-1.5 text-sm font-bold ${B.ink}`}>{m.name}</Text>
                  </Pressable>
                );
              })}
            </View>
            {method === 'UPI' && sale.paymentMethod !== 'UPI' && (
              <TextInput
                value={form.upiId}
                onChangeText={v => set('upiId', v)}
                placeholder="UPI ID"
                placeholderTextColor="#8A869E"
                autoCapitalize="none"
                className={box}
              />
            )}
            {newCard &&
              cardFields.map(([key, name]) => (
                <TextInput
                  key={key}
                  value={form[key] ?? ''}
                  onChangeText={v => set(key, v)}
                  placeholder={name}
                  placeholderTextColor="#8A869E"
                  secureTextEntry={key === 'cvv'}
                  className={box}
                />
              ))}

            <Text className={label}>Why are you changing it?</Text>
            <TextInput
              value={reason}
              onChangeText={setReason}
              multiline
              maxLength={400}
              textAlignVertical="top"
              placeholder="Customer paid cash, not UPI"
              placeholderTextColor="#8A869E"
              className={`h-[80px] py-3 ${box}`}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
