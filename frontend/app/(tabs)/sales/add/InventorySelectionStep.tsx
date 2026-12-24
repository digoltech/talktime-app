import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, Pressable, View, Text } from 'react-native';

import { notifyError } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import { InventoryType } from '@/types/sale.types';
import salesService from '@/services/sales.service';
import { useSaleForm } from '@/context/SaleFormContext';
import { BillItemPicker } from '@/components/sale/BillItemPicker';

const ink = 'text-[#15121F] dark:text-white';
const card = 'rounded-3xl bg-white dark:bg-gray-900';

export default function InventorySelectionStep() {
  const { addOrToggleItems, clearItems, formData, lineItems, purchaseSubtotal, updateItemQty } = useSaleForm();
  const [errors, setErrors] = useState<{ inventory?: string; customerId?: string }>({});
  const router = useRouter();
  const { accessToken } = useAuth();
  const [customer, setCustomer] = useState<any>(null);

  useEffect(() => {
    if (!formData.customerId) return;
    salesService
      .get<any>(`/customers/${formData.customerId}`, {}, { accessToken })
      .then(res => setCustomer(res.data.data ?? res.data.customer))
      .catch(() => setCustomer(null));
  }, [accessToken, formData.customerId]);

  const [selectedType, setSelectedType] = useState<InventoryType | ''>(lineItems[0]?.type || '');

  const validateStep = () => {
    const errs: typeof errors = {};
    if (!lineItems.length) errs.inventory = 'Select at least one inventory item';
    if (!formData.customerId) errs.customerId = 'Customer is required';
    setErrors(errs);
    if (Object.keys(errs).length) {
      notifyError('Please complete required fields', { title: 'Validation Error' });
      return false;
    }
    return true;
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between">
          <Text onPress={() => router.back()} className="w-14 text-[15px] font-bold text-[#5B4BFF]">
            Back
          </Text>
          <Text className={`text-base font-bold ${ink}`}>New bill</Text>
          <Text className="w-14 text-right font-bold text-[#6B6780]">2 / 3</Text>
        </View>
        <View className="flex-row justify-between my-4">
          {[1, 2, 3].map(step => (
            <View key={step} className={`w-[32%] h-1 rounded-full ${step < 3 ? 'bg-[#5B4BFF]' : 'bg-[#E3E1EC]'}`} />
          ))}
        </View>

        {!!customer && (
          <View className={`flex-row items-center p-3 mb-3 ${card}`}>
            <View className="flex-1">
              <Text className={`text-[15px] font-bold ${ink}`}>{customer.name}</Text>
              <Text className="text-[13px] text-[#6B6780]">{customer.phoneNumber}</Text>
            </View>
            <Text onPress={() => router.back()} className="text-[13px] font-bold text-[#5B4BFF]">
              Change
            </Text>
          </View>
        )}

        <View>
          <BillItemPicker
            selectedKeys={lineItems.map(li => `${li.id}:${li.phoneVariantId}`)}
            selectedType={selectedType}
            setSelectedType={type => {
              if (lineItems.length && selectedType && selectedType !== type) clearItems();
              setSelectedType(type);
            }}
            onAddItems={addOrToggleItems}
          />
          {!!errors.inventory && <Text className="mt-2 text-sm text-red-600">{errors.inventory}</Text>}
        </View>

        {lineItems.map(li => (
          <View key={li.id} className={`flex-row items-center p-3 mt-3 ${card}`}>
            <View className="flex-1 mr-2">
              <Text numberOfLines={1} className={`text-[15px] font-bold ${ink}`}>
                {li.name}
              </Text>
              <Text className="text-[13px] text-[#6B6780]">₹{li.unitFinalPurchasePrice.toLocaleString('en-IN')}</Text>
            </View>
            <Pressable
              accessibilityLabel="Less"
              hitSlop={8}
              onPress={() => updateItemQty(li.id, Math.max(1, li.quantity - 1))}
            >
              <Feather name="minus-circle" size={24} color="#5B4BFF" />
            </Pressable>
            <Text className={`w-8 text-center font-bold ${ink}`}>{li.quantity}</Text>
            <Pressable accessibilityLabel="More" hitSlop={8} onPress={() => updateItemQty(li.id, li.quantity + 1)}>
              <Feather name="plus-circle" size={24} color="#5B4BFF" />
            </Pressable>
            <Pressable accessibilityLabel="Remove" hitSlop={8} className="ml-3" onPress={() => addOrToggleItems([li])}>
              <Feather name="trash-2" size={20} color="#C62828" />
            </Pressable>
          </View>
        ))}
      </ScrollView>

      {
        <View className="px-5 pt-2 pb-4">
          <View className="flex-row justify-between mb-2">
            <Text className="font-bold text-[#6B6780]">
              {lineItems.length} {lineItems.length === 1 ? 'item' : 'items'}
            </Text>
            <Text className={`text-xl font-extrabold ${ink}`}>₹{purchaseSubtotal.toLocaleString('en-IN')}</Text>
          </View>
          <Pressable
            onPress={() => {
              if (validateStep()) router.push('/sales/add/PaymentSelectionStep');
            }}
            className="h-[52px] rounded-full items-center justify-center bg-[#5B4BFF]"
          >
            <Text className="text-base font-bold text-white">Next · Payment</Text>
          </Pressable>
        </View>
      }
    </SafeAreaView>
  );
}
