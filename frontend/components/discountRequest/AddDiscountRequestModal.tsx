// components/discountRequest/AddDiscountRequestModal.tsx

import { useState, useRef } from 'react';
import Toast from 'react-native-toast-message';
import { FontAwesome } from '@expo/vector-icons';
import { Modal, ScrollView, View, Text, TextInput, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Picker } from '@react-native-picker/picker';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/InputField';
import { DiscountRequestFormData, DiscountStatus, InventoryType } from '@/types/discountRequest.types';

interface AddDiscountRequestModalProps {
  isDark: boolean;
  visible: boolean;
  onClose: () => void;
  onDiscountRequestAdded: (discountRequestId: string) => void;
}

export const AddDiscountRequestModal: React.FC<AddDiscountRequestModalProps> = ({
  isDark,
  visible,
  onClose,
  onDiscountRequestAdded,
}) => {
  const [formData, setFormData] = useState<DiscountRequestFormData>({
    inventoryType: InventoryType.NEW_PHONE,
    inventoryId: '',
    customerName: '',
    originalPrice: '',
    requestedPrice: '',
    phoneVariantId: '',
    storeId: '',
    discountId: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof DiscountRequestFormData, string>>>({});
  const [loading, setLoading] = useState(false);
  const { accessToken } = useAuth();

  const inventoryIdRef = useRef<TextInput>(null);
  const customerNameRef = useRef<TextInput>(null);
  const originalPriceRef = useRef<TextInput>(null);
  const requestedPriceRef = useRef<TextInput>(null);
  const phoneVariantIdRef = useRef<TextInput>(null);
  const storeIdRef = useRef<TextInput>(null);
  const discountIdRef = useRef<TextInput>(null);

  const handleInputChange = (key: keyof DiscountRequestFormData, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    setErrors(prev => ({ ...prev, [key]: '' }));
  };

  const validateForm = () => {
    const newErrors: Partial<Record<keyof DiscountRequestFormData, string>> = {};
    if (!formData.inventoryType) newErrors.inventoryType = 'Inventory type is required';
    if (!formData.inventoryId) newErrors.inventoryId = 'Inventory ID is required';
    if (!formData.originalPrice) newErrors.originalPrice = 'Original price is required';
    if (!formData.requestedPrice) newErrors.requestedPrice = 'Requested price is required';
    if (!formData.storeId) newErrors.storeId = 'Store ID is required';
    if (Number(formData.requestedPrice) > Number(formData.originalPrice)) {
      newErrors.requestedPrice = 'Requested price must be less than or equal to original price';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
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
      const response = await api.post('/discount-requests/add', payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      Toast.show({
        position: 'bottom',
        text1: 'Discount Request Added',
        text2: 'Discount request created successfully',
        type: 'success',
      });
      onDiscountRequestAdded(response.data.discountRequest.id.toString());
      setFormData({
        inventoryType: InventoryType.NEW_PHONE,
        inventoryId: '',
        customerName: '',
        originalPrice: '',
        requestedPrice: '',
        phoneVariantId: '',
        storeId: '',
        discountId: '',
      });
      setErrors({});
      onClose();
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

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
        <ScrollView contentContainerStyle={{ padding: 6, paddingBottom: 100 }} keyboardShouldPersistTaps="handled">
          <View className="pt-6 pb-4">
            <View className="flex-row items-center justify-between mb-3 mt-6 ml-3">
              <Pressable
                onPress={() => {
                  setFormData({
                    inventoryType: InventoryType.NEW_PHONE,
                    inventoryId: '',
                    customerName: '',
                    originalPrice: '',
                    requestedPrice: '',
                    phoneVariantId: '',
                    storeId: '',
                    discountId: '',
                  });
                  setErrors({});
                  onClose();
                }}
                className="w-12 h-12 rounded-full bg-white dark:bg-gray-800 items-center justify-center shadow-md"
              >
                <FontAwesome name="close" size={18} color={isDark ? '#D1D5DB' : '#4B5563'} />
              </Pressable>
            </View>
            <View className="flex-1 items-center">
              <Text className="text-2xl font-bold text-gray-900 dark:text-white mx-auto mb-1">
                Add Discount Request
              </Text>
              <Text className="text-base font-medium text-gray-600 dark:text-gray-300 mx-auto mb-6">
                Enter the details of the discount request
              </Text>
            </View>
          </View>
          <View className="mx-0 mb-6">
            <View className="bg-white dark:bg-gray-900 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 p-6">
              <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Request Information</Text>
              <Text className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Inventory Type</Text>
              <View className="border border-gray-200 dark:border-gray-700 rounded-lg mb-4">
                <Picker
                  selectedValue={formData.inventoryType}
                  onValueChange={value => handleInputChange('inventoryType', value)}
                  style={{ color: isDark ? '#fff' : '#000' }}
                >
                  {Object.values(InventoryType).map(type => (
                    <Picker.Item key={type} label={type} value={type} />
                  ))}
                </Picker>
              </View>
              {errors.inventoryType && <Text className="text-red-500 mb-2">{errors.inventoryType}</Text>}
              <InputField
                placeholder="Inventory ID"
                value={formData.inventoryId}
                onChangeText={value => handleInputChange('inventoryId', value)}
                keyboardType="numeric"
                required
                ref={inventoryIdRef}
              />
              {errors.inventoryId && <Text className="text-red-500 mb-2">{errors.inventoryId}</Text>}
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
                placeholder="Store ID"
                value={formData.storeId}
                onChangeText={value => handleInputChange('storeId', value)}
                keyboardType="numeric"
                required
                ref={storeIdRef}
              />
              {errors.storeId && <Text className="text-red-500 mb-2">{errors.storeId}</Text>}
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
          </View>
        </ScrollView>
        <Toast />
      </SafeAreaView>
    </Modal>
  );
};
