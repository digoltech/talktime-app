// components/modals/AddPricingModal.tsx
import { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TextInput,
  Pressable,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';

interface AddPricingModalProps {
  visible: boolean;
  onClose: () => void;
  phoneId: number;
  phoneName: string;
  onSuccess: () => void;
  isDark: boolean;
}

export function AddPricingModal({ visible, onClose, phoneId, phoneName, onSuccess, isDark }: AddPricingModalProps) {
  const [pricingMin, setPricingMin] = useState('');
  const [pricingMax, setPricingMax] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({ pricingMin: '', pricingMax: '' });
  const { accessToken } = useAuth();

  const validatePrices = (): boolean => {
    const newErrors = { pricingMin: '', pricingMax: '' };
    let isValid = true;

    // Check if fields are empty
    if (!pricingMin.trim()) {
      newErrors.pricingMin = 'Minimum price is required';
      isValid = false;
    }

    if (!pricingMax.trim()) {
      newErrors.pricingMax = 'Maximum price is required';
      isValid = false;
    }

    // Validate numeric values
    const minPrice = parseFloat(pricingMin);
    const maxPrice = parseFloat(pricingMax);

    if (isNaN(minPrice) || minPrice <= 0) {
      newErrors.pricingMin = 'Please enter a valid positive number';
      isValid = false;
    }

    if (isNaN(maxPrice) || maxPrice <= 0) {
      newErrors.pricingMax = 'Please enter a valid positive number';
      isValid = false;
    }

    // Check if max is greater than min
    if (isValid && maxPrice <= minPrice) {
      newErrors.pricingMax = 'Maximum price must be greater than minimum price';
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleSubmit = async () => {
    if (!validatePrices()) {
      return;
    }

    try {
      setLoading(true);
      await api.patch(
        `/oldPhones/assign-Price/${phoneId}`,
        {
          pricingMin: parseFloat(pricingMin),
          pricingMax: parseFloat(pricingMax),
        },
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      Toast.show({
        position: 'bottom',
        text1: 'Success',
        text2: 'Pricing added successfully',
        type: 'success',
      });

      // Reset form
      setPricingMin('');
      setPricingMax('');
      setErrors({ pricingMin: '', pricingMax: '' });

      // Call success callback and close modal
      onSuccess();
      onClose();
    } catch (error: any) {
      console.error('Error assigning price:', error);
      Toast.show({
        position: 'bottom',
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to assign pricing',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setPricingMin('');
    setPricingMax('');
    setErrors({ pricingMin: '', pricingMax: '' });
    onClose();
  };

  const handleMinPriceChange = (text: string) => {
    // Only allow numbers and decimal point
    const cleaned = text.replace(/[^0-9.]/g, '');
    // Prevent multiple decimal points
    const parts = cleaned.split('.');
    const formatted = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : cleaned;
    setPricingMin(formatted);
    if (errors.pricingMin) {
      setErrors(prev => ({ ...prev, pricingMin: '' }));
    }
  };

  const handleMaxPriceChange = (text: string) => {
    const cleaned = text.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    const formatted = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : cleaned;
    setPricingMax(formatted);
    if (errors.pricingMax) {
      setErrors(prev => ({ ...prev, pricingMax: '' }));
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        <Pressable className="flex-1 bg-black/50 justify-center items-center px-6" onPress={handleClose}>
          <Pressable
            className="w-full max-w-md bg-white dark:bg-gray-800 rounded-3xl "
            onPress={e => e.stopPropagation()}
          >
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Header */}
              <View className="bg-purple-600 dark:bg-purple-700 rounded-t-3xl px-6 py-6">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center flex-1">
                    <View className="w-12 h-12 rounded-full bg-white/20 items-center justify-center mr-3">
                      <FontAwesome name="rupee" size={24} color="#fff" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-xl font-bold text-white">Add Pricing</Text>
                      <Text className="text-sm text-purple-100 mt-1" numberOfLines={1}>
                        {phoneName}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={handleClose}
                    className="w-10 h-10 rounded-full bg-white/20 items-center justify-center"
                    disabled={loading}
                  >
                    <FontAwesome name="times" size={18} color="#fff" />
                  </Pressable>
                </View>
              </View>

              {/* Content */}
              <View className="px-6 py-6">
                <Text className="text-sm text-gray-600 dark:text-gray-400 mb-6">
                  Set the minimum and maximum pricing range for this device
                </Text>

                {/* Minimum Price Input */}
                <View className="mb-5">
                  <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    Minimum Price <Text className="text-red-500">*</Text>
                  </Text>
                  <View
                    className={`flex-row items-center bg-gray-50 dark:bg-gray-900 rounded-xl border-2 ${
                      errors.pricingMin ? 'border-red-500' : 'border-gray-200 dark:border-gray-700'
                    }`}
                  >
                    <View className="px-4 border-r border-gray-200 dark:border-gray-700">
                      <FontAwesome name="rupee" size={18} color={isDark ? '#9ca3af' : '#6b7280'} />
                    </View>
                    <TextInput
                      className="flex-1 px-4 py-4 text-base text-gray-900 dark:text-white"
                      placeholder="Enter minimum price"
                      placeholderTextColor={isDark ? '#6b7280' : '#9ca3af'}
                      value={pricingMin}
                      onChangeText={handleMinPriceChange}
                      keyboardType="decimal-pad"
                      editable={!loading}
                      maxLength={10}
                    />
                  </View>
                  {errors.pricingMin ? (
                    <View className="flex-row items-center mt-2">
                      <FontAwesome name="exclamation-circle" size={14} color="#ef4444" />
                      <Text className="text-sm text-red-500 ml-2">{errors.pricingMin}</Text>
                    </View>
                  ) : null}
                </View>

                {/* Maximum Price Input */}
                <View className="mb-6">
                  <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    Maximum Price <Text className="text-red-500">*</Text>
                  </Text>
                  <View
                    className={`flex-row items-center bg-gray-50 dark:bg-gray-900 rounded-xl border-2 ${
                      errors.pricingMax ? 'border-red-500' : 'border-gray-200 dark:border-gray-700'
                    }`}
                  >
                    <View className="px-4 border-r border-gray-200 dark:border-gray-700">
                      <FontAwesome name="rupee" size={18} color={isDark ? '#9ca3af' : '#6b7280'} />
                    </View>
                    <TextInput
                      className="flex-1 px-4 py-4 text-base text-gray-900 dark:text-white"
                      placeholder="Enter maximum price"
                      placeholderTextColor={isDark ? '#6b7280' : '#9ca3af'}
                      value={pricingMax}
                      onChangeText={handleMaxPriceChange}
                      keyboardType="decimal-pad"
                      editable={!loading}
                      maxLength={10}
                    />
                  </View>
                  {errors.pricingMax ? (
                    <View className="flex-row items-center mt-2">
                      <FontAwesome name="exclamation-circle" size={14} color="#ef4444" />
                      <Text className="text-sm text-red-500 ml-2">{errors.pricingMax}</Text>
                    </View>
                  ) : null}
                </View>

                {/* Price Range Preview */}
                {pricingMin && pricingMax && !errors.pricingMin && !errors.pricingMax && (
                  <View className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-4 mb-6">
                    <View className="flex-row items-center mb-2">
                      <FontAwesome name="info-circle" size={16} color="#8b5cf6" />
                      <Text className="text-sm font-semibold text-purple-700 dark:text-purple-300 ml-2">
                        Price Range Preview
                      </Text>
                    </View>
                    <Text className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                      ₹{parseFloat(pricingMin).toLocaleString('en-IN')} - ₹
                      {parseFloat(pricingMax).toLocaleString('en-IN')}
                    </Text>
                  </View>
                )}

                {/* Action Buttons */}
                <View className="flex-row gap-3">
                  <View className="flex-1">
                    <Pressable
                      onPress={handleClose}
                      disabled={loading}
                      className="bg-gray-200 dark:bg-gray-700 rounded-xl py-4 items-center"
                    >
                      <Text className="text-base font-semibold text-gray-700 dark:text-gray-300">Cancel</Text>
                    </Pressable>
                  </View>
                  <View className="flex-1">
                    <Pressable
                      onPress={handleSubmit}
                      disabled={loading}
                      className={`bg-purple-600 rounded-xl py-4 items-center ${loading ? 'opacity-50' : ''}`}
                    >
                      {loading ? (
                        <ActivityIndicator color="#fff" />
                      ) : (
                        <Text className="text-base font-semibold text-white">Add Pricing</Text>
                      )}
                    </Pressable>
                  </View>
                </View>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
