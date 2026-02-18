import { useState, useRef } from 'react';
import { useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';
import { ScrollView, View, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Picker } from '@react-native-picker/picker';
import { useColorScheme } from 'nativewind';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/InputField';
import { CommonHeader } from '@/components/common/CommonHeader';
import { InventorySelector } from '@/components/sale/InventorySelector';
import { DiscountRequestFormData, InventoryType } from '@/types/discountRequest.types';
import type { SaleLineItem } from '@/types/sale.types';

export default function AddDiscountRequest() {
  const [formData, setFormData] = useState<DiscountRequestFormData>({
    inventoryType: '' as InventoryType,
    inventoryId: '',
    customerName: '',
    originalPrice: '',
    requestedPrice: '',
    phoneVariantId: '',
    storeId: '',
    discountId: '',
  });
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [errors, setErrors] = useState<Partial<Record<keyof DiscountRequestFormData, string>>>({});
  const [loading, setLoading] = useState(false);
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();

  const customerNameRef = useRef<TextInput>(null);
  const originalPriceRef = useRef<TextInput>(null);
  const requestedPriceRef = useRef<TextInput>(null);
  const phoneVariantIdRef = useRef<TextInput>(null);
  const discountIdRef = useRef<TextInput>(null);

  const handleInputChange = (key: keyof DiscountRequestFormData, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    setErrors(prev => ({ ...prev, [key]: '' }));
  };

  const validateStep = () => {
    const newErrors: Partial<Record<keyof DiscountRequestFormData, string>> = {};
    if (step === 1 && !formData.inventoryType) {
      newErrors.inventoryType = 'Inventory type is required';
    }
    if (step === 2 && !formData.inventoryId) {
      newErrors.inventoryId = 'Please select an inventory item';
    }
    if (step === 3) {
      if (!formData.originalPrice) newErrors.originalPrice = 'Original price is required';
      if (!formData.requestedPrice) newErrors.requestedPrice = 'Requested price is required';
      if (!formData.storeId) newErrors.storeId = 'Store ID is required';
      if (Number(formData.requestedPrice) > Number(formData.originalPrice)) {
        newErrors.requestedPrice = 'Requested price must be less than or equal to original price';
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep()) {
      setStep(prev => (prev < 3 ? ((prev + 1) as 2 | 3) : prev));
    } else {
      Toast.show({
        position: 'bottom',
        text1: 'Validation Error',
        text2: 'Please complete the current step.',
        type: 'error',
      });
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(prev => (prev - 1) as 1 | 2);
    } else {
      router.back();
    }
  };

  const handleSubmit = async () => {
    if (!validateStep()) {
      Toast.show({
        position: 'bottom',
        text1: 'Validation Error',
        text2: 'Please fill in all required fields correctly.',
        type: 'error',
      });
      return;
    }
    try {
      setLoading(true);
      const payload = {
        inventoryType: formData.inventoryType,
        inventoryId: Number(formData.inventoryId),
        customerName: formData.customerName || undefined,
        originalPrice: Number(formData.originalPrice),
        requestedPrice: Number(formData.requestedPrice),
        phoneVariantId: formData.phoneVariantId ? Number(formData.phoneVariantId) : undefined,
        storeId: Number(formData.storeId),
        discountId: formData.discountId ? Number(formData.discountId) : undefined,
      };
      const response = await api.post('/discountRequests/add', payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      Toast.show({
        position: 'bottom',
        text1: 'Discount Request Added',
        text2: 'Discount request created successfully',
        type: 'success',
      });
      router.push('/(tabs)/sales/discountRequest');
    } catch (error: any) {
      Toast.show({
        position: 'bottom',
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to add discount request.',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleInventorySelect = (items: Omit<SaleLineItem, 'quantity'>[]) => {
    if (items.length > 0) {
      const item = items[0]; // Single selection for discount request
      setFormData(prev => ({
        ...prev,
        inventoryId: item.id,
        originalPrice: item.unitFinalPurchasePrice?.toString() || '',
        storeId: item.storeId?.toString() || '',
      }));
      setStep(3);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 6, paddingBottom: 100 }} keyboardShouldPersistTaps="handled">
        <View className="pt-6 pb-4">
          <CommonHeader
            title={`Add Discount Request - Step ${step}`}
            description="Enter the details of the discount request"
          />
        </View>
        <View className="mx-0 mb-6">
          <View className="bg-white dark:bg-gray-900 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 p-6">
            <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Request Information</Text>

            {step === 1 && (
              <>
                <Text className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Inventory Type</Text>
                <View className="border border-gray-200 dark:border-gray-700 rounded-lg mb-4">
                  <Picker
                    selectedValue={formData.inventoryType}
                    onValueChange={value => handleInputChange('inventoryType', value)}
                    style={{ color: isDark ? '#fff' : '#000' }}
                  >
                    <Picker.Item label="Select Inventory Type" value="" />
                    {Object.values(InventoryType).map(type => (
                      <Picker.Item key={type} label={type.replace('_', ' ')} value={type} />
                    ))}
                  </Picker>
                </View>
                {errors.inventoryType && <Text className="text-red-500 mb-2">{errors.inventoryType}</Text>}
                <Button
                  title="Next"
                  variant="primary"
                  size="small"
                  onPress={handleNext}
                  icon="arrow-right"
                  style={{ marginTop: 20 }}
                />
              </>
            )}

            {step === 2 && (
              <>
                <InventorySelector
                  isDark={isDark}
                  // selectedType={handleInputChange}
                  selectedType={formData.inventoryType}
                  onAddItems={handleInventorySelect}
                />
                {errors.inventoryId && <Text className="text-red-500 mb-2">{errors.inventoryId}</Text>}
                <View className="flex-row justify-between">
                  <Button
                    title="Back"
                    variant="secondary"
                    size="small"
                    onPress={handleBack}
                    icon="arrow-left"
                    style={{ marginTop: 20, flex: 1, marginRight: 8 }}
                  />
                  <Button
                    title="Next"
                    variant="primary"
                    size="small"
                    onPress={handleNext}
                    icon="arrow-right"
                    style={{ marginTop: 20, flex: 1, marginLeft: 8 }}
                  />
                </View>
              </>
            )}

            {step === 3 && (
              <>
                <InputField
                  placeholder="Customer Name"
                  value={formData.customerName}
                  onChangeText={value => handleInputChange('customerName', value)}
                  ref={customerNameRef}
                />
                <InputField
                  placeholder="Original Price"
                  value={formData.originalPrice}
                  onChangeText={value => handleInputChange('originalPrice', value)}
                  keyboardType="numeric"
                  required
                  ref={originalPriceRef}
                />
                {errors.originalPrice && <Text className="text-red-500 mb-2">{errors.originalPrice}</Text>}
                <InputField
                  placeholder="Requested Price"
                  value={formData.requestedPrice}
                  onChangeText={value => handleInputChange('requestedPrice', value)}
                  keyboardType="numeric"
                  required
                  ref={requestedPriceRef}
                />
                {errors.requestedPrice && <Text className="text-red-500 mb-2">{errors.requestedPrice}</Text>}
                <InputField
                  placeholder="Phone Variant ID (optional)"
                  value={formData.phoneVariantId}
                  onChangeText={value => handleInputChange('phoneVariantId', value)}
                  keyboardType="numeric"
                  ref={phoneVariantIdRef}
                />
                <InputField
                  placeholder="Discount ID (optional)"
                  value={formData.discountId}
                  onChangeText={value => handleInputChange('discountId', value)}
                  keyboardType="numeric"
                  ref={discountIdRef}
                />
                <InputField
                  placeholder="Store ID"
                  value={formData.storeId}
                  onChangeText={value => handleInputChange('storeId', value)}
                  keyboardType="numeric"
                  required
                  ref={null}
                  editable={false}
                />
                {errors.storeId && <Text className="text-red-500 mb-2">{errors.storeId}</Text>}
                <View className="flex-column justify-between">
                  <Button
                    title="Back"
                    variant="secondary"
                    size="small"
                    onPress={handleBack}
                    icon="arrow-left"
                    style={{ marginTop: 20 }}
                  />
                  <Button
                    title="Add Discount Request"
                    variant="primary"
                    size="small"
                    onPress={handleSubmit}
                    loading={loading}
                    disabled={loading}
                    icon="plus"
                    style={{ marginTop: 20 }}
                  />
                </View>
              </>
            )}
          </View>
        </View>
      </ScrollView>
      <Toast />
    </SafeAreaView>
  );
}
