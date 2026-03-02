import { useEffect, useMemo, useState } from 'react';
import { FontAwesome } from '@expo/vector-icons';
import { Modal, ScrollView, View, Text, Pressable, StatusBar } from 'react-native';
import { notifyError, notifySuccess } from '@/lib/toast';
import api from '@/services/discountRequest.service';
import { useAuth } from '@/context/AuthContext';
import { useSaleForm } from '@/context/SaleFormContext';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/InputField';
import type { InventoryType } from '@/types/sale.types';

interface DiscountRequestModalProps {
  visible: boolean;
  onClose: () => void;
  inventoryType: InventoryType;
  inventoryId: string;
  storeId?: string;
  originalPrice?: number;
  phoneVariantId?: string | null;
  canSubmit?: boolean;
  blockedReason?: string;
  isDark: boolean;
  onSuccess?: () => void;
}

export const DiscountRequestModal = ({
  visible,
  onClose,
  inventoryType,
  inventoryId,
  storeId,
  originalPrice,
  phoneVariantId,
  canSubmit = true,
  blockedReason,
  isDark,
  onSuccess,
}: DiscountRequestModalProps) => {
  const { lineItems } = useSaleForm();
  const { accessToken } = useAuth();

  const lineItem = lineItems.find(li => li.id === inventoryId);
  const resolvedOriginalPrice = useMemo(() => {
    if (originalPrice && Number(originalPrice) > 0) {
      return String(Number(originalPrice));
    }
    if (lineItem?.unitSalePrice && Number(lineItem.unitSalePrice) > 0) {
      return String(Number(lineItem.unitSalePrice));
    }
    if (lineItem?.unitFinalPurchasePrice && Number(lineItem.unitFinalPurchasePrice) > 0) {
      return String(Number(lineItem.unitFinalPurchasePrice));
    }
    return '';
  }, [lineItem?.unitFinalPurchasePrice, lineItem?.unitSalePrice, originalPrice]);

  const getInitialFormData = () => ({
    customerName: '',
    originalPrice: resolvedOriginalPrice,
    requestedPrice: '',
    phoneVariantId: phoneVariantId ? String(phoneVariantId) : '',
    discountId: '',
  });
  const [formData, setFormData] = useState(getInitialFormData);
  const [errors, setErrors] = useState<Partial<Record<keyof typeof formData, string>>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      setFormData(getInitialFormData());
      setErrors({});
      setLoading(false);
    }
  }, [visible, resolvedOriginalPrice, phoneVariantId, inventoryId]);

  const handleInputChange = (key: keyof typeof formData, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    setErrors(prev => ({ ...prev, [key]: '' }));
  };

  const validate = () => {
    const newErrors: Partial<Record<keyof typeof formData, string>> = {};
    const original = Number(formData.originalPrice);
    const requested = Number(formData.requestedPrice);

    if (!formData.originalPrice || !(original > 0)) {
      newErrors.originalPrice = 'Original price is required';
    }
    if (!formData.requestedPrice || !(requested > 0)) {
      newErrors.requestedPrice = 'Requested price is required';
    }
    if (original > 0 && requested > 0 && requested >= original) {
      newErrors.requestedPrice = 'Requested price must be lower than original price';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!canSubmit) {
      notifyError(blockedReason || 'Discount request is not available for this item.', { title: 'Unavailable' });
      return;
    }
    if (!validate()) {
      notifyError('Please fill in all required fields correctly.', { title: 'Validation Error' });
      return;
    }
    try {
      setLoading(true);
      const payload = {
        inventoryType,
        inventoryId: Number(inventoryId),
        customerName: formData.customerName || undefined,
        originalPrice: Number(formData.originalPrice),
        requestedPrice: Number(formData.requestedPrice),
        phoneVariantId: formData.phoneVariantId ? Number(formData.phoneVariantId) : undefined,
        storeId: storeId ? Number(storeId) : undefined,
        discountId: formData.discountId ? Number(formData.discountId) : undefined,
      };
      await api.post('/discountRequests/add', payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      notifySuccess('Discount Request Added', 'Discount request created successfully. Awaiting approval.');
      onSuccess?.();
      onClose();
    } catch (error: any) {
      notifyError('Failed to add discount request.', { title: 'Error' });
    } finally {
      setLoading(false);
    }
  };

  const calculateDiscount = () => {
    const original = Number(formData.originalPrice) || 0;
    const requested = Number(formData.requestedPrice) || 0;
    if (original > 0 && requested > 0 && requested < original) {
      const discount = ((original - requested) / original) * 100;
      return discount.toFixed(1);
    }
    return null;
  };

  const discountPercentage = calculateDiscount();

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose} statusBarTranslucent>
      <StatusBar backgroundColor="rgba(0, 0, 0, 0.5)" barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View className="flex-1 justify-end bg-black/60">
        <Pressable className="flex-1" onPress={onClose} />

        <View className="bg-white dark:bg-gray-900 rounded-t-3xl shadow-2xl max-h-[85%]">
          {/* Header with gradient accent */}
          <View className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-t-3xl px-6 py-5 border-b border-gray-100 dark:border-gray-800">
            <View className="flex-row justify-between items-center">
              <View className="flex-1">
                <Text className="text-2xl font-bold text-white mb-1">Request Discount</Text>
                <Text className="text-sm text-blue-50 opacity-90">Submit for approval</Text>
              </View>
              <Pressable
                onPress={onClose}
                className="w-10 h-10 rounded-full bg-white/20 items-center justify-center active:bg-white/30"
              >
                <FontAwesome name="times" size={20} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          <ScrollView className="px-6 py-6" showsVerticalScrollIndicator={false} bounces={false}>
            {/* Product Info Card */}
            <View className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-4 mb-6 border border-gray-200 dark:border-gray-700">
              <View className="flex-row items-center mb-3">
                <View className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900 items-center justify-center mr-3">
                  <FontAwesome name="mobile" size={20} color={isDark ? '#60A5FA' : '#3B82F6'} />
                </View>
                <View className="flex-1">
                  <Text className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">MODEL NAME</Text>
                  <Text className="text-base font-semibold text-gray-900 dark:text-white">
                    {lineItem?.name || 'Unknown Model'}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center justify-between pt-3 border-t border-gray-200 dark:border-gray-700">
                <View>
                  <Text className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">INVENTORY TYPE</Text>
                  <Text className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    {inventoryType.replace('_', ' ')}
                  </Text>
                </View>

                {inventoryType === 'OLD_PHONE' && lineItem?.unitFinalPurchasePrice && (
                  <View className="items-end">
                    <Text className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">PURCHASE PRICE</Text>
                    <Text className="text-sm font-bold text-green-600 dark:text-green-400">
                      ₹{lineItem.unitFinalPurchasePrice.toLocaleString()}
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* Discount Calculator Card */}
            {discountPercentage && (
              <View className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 rounded-2xl p-4 mb-6 border border-green-200 dark:border-green-800">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center">
                    <FontAwesome name="tag" size={18} color={isDark ? '#34D399' : '#10B981'} />
                    <Text className="text-sm font-medium text-green-700 dark:text-green-300 ml-2">Discount Amount</Text>
                  </View>
                  <Text className="text-2xl font-bold text-green-600 dark:text-green-400">{discountPercentage}%</Text>
                </View>
              </View>
            )}

            {/* Form Section */}
            <Text className="text-lg font-bold text-gray-900 dark:text-white mb-4">Request Details</Text>
            {!canSubmit && blockedReason ? (
              <View className="mb-4 rounded-2xl border border-yellow-200 bg-yellow-50 p-4 dark:border-yellow-800 dark:bg-yellow-900/20">
                <Text className="text-sm font-medium text-yellow-800 dark:text-yellow-300">{blockedReason}</Text>
              </View>
            ) : null}

            <InputField
              placeholder="Customer Name (optional)"
              value={formData.customerName}
              onChangeText={value => handleInputChange('customerName', value)}
            />

            <View className="mb-4">
              <Text className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2 ml-1">ORIGINAL PRICE *</Text>
              <InputField
                placeholder="Enter original price"
                value={formData.originalPrice}
                onChangeText={value => handleInputChange('originalPrice', value)}
                keyboardType="numeric"
                required
              />
              {errors.originalPrice && (
                <View className="flex-row items-center mt-2 ml-1">
                  <FontAwesome name="exclamation-circle" size={14} color="#EF4444" />
                  <Text className="text-sm text-red-500 ml-2">{errors.originalPrice}</Text>
                </View>
              )}
            </View>

            <View className="mb-4">
              <Text className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2 ml-1">
                REQUESTED PRICE *
              </Text>
              <InputField
                placeholder="Enter requested price"
                value={formData.requestedPrice}
                onChangeText={value => handleInputChange('requestedPrice', value)}
                keyboardType="numeric"
                required
              />
              {errors.requestedPrice && (
                <View className="flex-row items-center mt-2 ml-1">
                  <FontAwesome name="exclamation-circle" size={14} color="#EF4444" />
                  <Text className="text-sm text-red-500 ml-2">{errors.requestedPrice}</Text>
                </View>
              )}
            </View>

            {/* Optional Fields Collapsible Section */}
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-3 mt-2">Optional Information</Text>

            {!phoneVariantId ? (
              <InputField
                placeholder="Phone Variant ID"
                value={formData.phoneVariantId}
                onChangeText={value => handleInputChange('phoneVariantId', value)}
                keyboardType="numeric"
              />
            ) : (
              <View className="mb-4 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-800">
                <Text className="text-xs font-medium text-gray-500 dark:text-gray-400">Phone Variant ID</Text>
                <Text className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">{formData.phoneVariantId}</Text>
              </View>
            )}

            <InputField
              placeholder="Discount ID"
              value={formData.discountId}
              onChangeText={value => handleInputChange('discountId', value)}
              keyboardType="numeric"
            />
          </ScrollView>

          {/* Fixed Bottom Action Buttons */}
          <View className="px-6 py-4 bg-gray-50 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
            <Button
              title={loading ? 'Submitting...' : 'Create Discount Request'}
              variant="primary"
              size="medium"
              onPress={handleSubmit}
              loading={loading}
              disabled={loading || !canSubmit}
              style={{ marginBottom: 8 }}
            />
            <Pressable onPress={onClose} disabled={loading} className="py-3 items-center active:opacity-70">
              <Text className="text-sm font-semibold text-gray-600 dark:text-gray-400">Cancel</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};
