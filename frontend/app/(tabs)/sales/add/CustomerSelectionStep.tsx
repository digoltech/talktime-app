import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import Toast from 'react-native-toast-message';
import { FontAwesome } from '@expo/vector-icons';
import { ScrollView, Pressable, View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { useSaleForm } from '@/context/SaleFormContext';
import { CustomerSelector } from '@/components/sale/CustomerSelector';
import { AddCustomerModal } from '@/components/sale/AddCustomerModal';

export default function CustomerSelectionStep() {
  const { formData, setFormData } = useSaleForm();
  const [errors, setErrors] = useState<{ customerId?: string }>({});
  const [modalVisible, setModalVisible] = useState(false);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();

  const validateStep = () => {
    if (!formData.customerId) {
      setErrors({ customerId: 'Customer is required' });
      Toast.show({
        position: 'bottom',
        text1: 'Validation Error',
        text2: 'Please select a customer to proceed.',
        type: 'error',
      });
      return false;
    }
    setErrors({});
    return true;
  };

  const handleNext = () => {
    if (validateStep()) {
      router.push('/sales/add/InventorySelectionStep');
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      {/* Header */}
      <View className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 px-4 py-4">
        <View className="flex-row items-center justify-between">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 items-center justify-center"
          >
            <FontAwesome name="arrow-left" size={16} color={isDark ? '#D1D5DB' : '#4B5563'} />
          </Pressable>

          <View className="flex-1 items-center mx-4">
            <Text className="text-lg font-bold text-gray-900 dark:text-white">Select Customer</Text>
            <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Step 1 of 3</Text>
          </View>

          <View className="w-10" />
        </View>

        {/* Progress Bar */}
        <View className="flex-row mt-4 space-x-2">
          <View className="flex-1 h-1 bg-blue-500 rounded-full" />
          <View className="flex-1 h-1 bg-gray-200 dark:bg-gray-700 rounded-full" />
          <View className="flex-1 h-1 bg-gray-200 dark:bg-gray-700 rounded-full" />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Main Card */}
        <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 mb-4">
          <Text className="text-base font-semibold text-gray-900 dark:text-white mb-1">Customer Information</Text>
          <Text className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            Select an existing customer or add a new one
          </Text>

          <CustomerSelector
            selectedCustomerId={formData.customerId}
            onSelect={value => setFormData({ customerId: value })}
            isDark={isDark}
          />

          {errors.customerId && (
            <View className="flex-row items-center mt-3 px-3 py-2 bg-red-50 dark:bg-red-900/20 rounded-lg">
              <FontAwesome name="exclamation-circle" size={14} color="#EF4444" />
              <Text className="text-sm text-red-600 dark:text-red-400 ml-2">{errors.customerId}</Text>
            </View>
          )}

          <Button
            title="Add New Customer"
            variant="secondary"
            size="medium"
            onPress={() => setModalVisible(true)}
            icon="plus"
            style={{ marginTop: 16 }}
          />
        </View>
      </ScrollView>

      {/* Fixed Bottom Button */}
      <View className="absolute bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 px-4 py-4">
        <Button title="Next Step" variant="primary" size="small" onPress={handleNext} disabled={!formData.customerId} />
      </View>

      <AddCustomerModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onCustomerAdded={customerId => {
          setFormData({ customerId });
          setModalVisible(false);
          router.push('/sales/add/InventorySelectionStep');
        }}
        isDark={isDark}
      />
      <Toast />
    </SafeAreaView>
  );
}
