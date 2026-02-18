// components/oldPhone/AddPurchaseModal.tsx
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
import { CustomerSelector } from '@/components/sale/CustomerSelector';
import { AddCustomerModal } from '@/components/sale/AddCustomerModal';

interface AddPurchaseModalProps {
  visible: boolean;
  onClose: () => void;
  phoneId: number;
  phoneName: string;
  pricingMin: string | null;
  pricingMax: string | null;
  onSuccess: () => void;
  isDark: boolean;
}

type PurchaseStep = 'customer' | 'price' | 'confirm';
type PurchaseDecision = 'APPROVED' | 'REJECTED' | null;

export function AddPurchaseModal({
  visible,
  onClose,
  phoneId,
  phoneName,
  pricingMin,
  pricingMax,
  onSuccess,
  isDark,
}: AddPurchaseModalProps) {
  const [currentStep, setCurrentStep] = useState<PurchaseStep>('customer');
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [finalPrice, setFinalPrice] = useState('');
  const [decision, setDecision] = useState<PurchaseDecision>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({ customer: '', price: '', reason: '' });
  const [addCustomerModalVisible, setAddCustomerModalVisible] = useState(false);
  const { accessToken } = useAuth();

  const minPrice = parseFloat(pricingMin || '0');
  const maxPrice = parseFloat(pricingMax || '0');

  const resetModal = () => {
    setCurrentStep('customer');
    setCustomerId(null);
    setFinalPrice('');
    setDecision(null);
    setRejectionReason('');
    setErrors({ customer: '', price: '', reason: '' });
  };

  const handleClose = () => {
    if (!loading) {
      resetModal();
      onClose();
    }
  };

  const validateCustomer = (): boolean => {
    if (!customerId) {
      setErrors(prev => ({ ...prev, customer: 'Please select a customer' }));
      return false;
    }
    setErrors(prev => ({ ...prev, customer: '' }));
    return true;
  };

  const validatePrice = (): boolean => {
    const next = { customer: '', price: '', reason: '' };
    let ok = true;

    if (!finalPrice.trim()) {
      next.price = 'Final price is required';
      ok = false;
    } else {
      const price = Number(finalPrice);
      if (!Number.isFinite(price) || price <= 0) {
        next.price = 'Please enter a valid price';
        ok = false;
      } else {
        // Only enforce range if you actually have one
        const hasRange = Number.isFinite(minPrice) && Number.isFinite(maxPrice) && minPrice > 0 && maxPrice > 0;
        if (hasRange && (price < minPrice || price > maxPrice)) {
          next.price = `Price must be between ₹${minPrice} and ₹${maxPrice}`;
          ok = false;
        }
      }
    }

    setErrors(next);
    return ok;
  };

  const handleSubmit = async () => {
    if (!decision) return;

    // Validate inputs for the chosen decision
    if (decision === 'APPROVED') {
      if (!customerId) {
        setErrors(prev => ({ ...prev, customer: 'Please select a customer' }));
        return;
      }
      if (!validatePrice()) return;
    } else if (decision === 'REJECTED' && !rejectionReason.trim()) {
      setErrors(prev => ({ ...prev, reason: 'Please provide a rejection reason' }));
      return;
    }

    try {
      setLoading(true);

      const url = `/oldPhones/finalize/${phoneId}`;
      const body =
        decision === 'APPROVED'
          ? {
              status: 'APPROVED', // <-- matches backend zod schema
              finalPurchasePrice: Number(finalPrice),
              customerId: Number(customerId),
              comment: 'Purchase finalized successfully',
            }
          : {
              status: 'REJECTED', // <-- matches backend zod schema
              comment: rejectionReason.trim(),
            };

      // Helpful debug (remove later)
      console.log('[FinalizePurchase] PATCH', url, body);

      const res = await api.patch(url, body, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      console.log('[FinalizePurchase] response', res?.status, res?.data);

      const updated = res?.data?.oldPhone;

      // --- Validate server outcome to avoid "success but unchanged" illusion ---
      if (decision === 'APPROVED') {
        const statusOk = updated?.purchaseStatus === 'APPROVED' && updated?.isPurchased === true;
        const priceOk = updated?.finalPurchasePrice && Number(updated.finalPurchasePrice) > 0;
        if (!statusOk || !priceOk) {
          Toast.show({
            position: 'bottom',
            type: 'error',
            text1: 'Finalize failed',
            text2:
              'Server did not apply the approval. Ensure final price is valid (and within assigned range, if set).',
          });
          setLoading(false);
          return;
        }
      } else if (decision === 'REJECTED') {
        const statusOk = updated?.purchaseStatus === 'REJECTED' && updated?.isPurchased === false;
        if (!statusOk) {
          Toast.show({
            position: 'bottom',
            type: 'error',
            text1: 'Rejection failed',
            text2: 'Server did not apply the rejection.',
          });
          setLoading(false);
          return;
        }
      }

      // If we reach here, the server has actually applied the change
      Toast.show({
        position: 'bottom',
        type: 'success',
        text1: 'Success',
        text2: `Purchase ${decision === 'APPROVED' ? 'APPROVED' : 'REJECTED'} successfully`,
      });

      resetModal();
      onSuccess(); // refresh details
      onClose();
    } catch (error: any) {
      console.error('[FinalizePurchase] error', {
        message: error?.message,
        status: error?.response?.status,
        data: error?.response?.data,
      });
      Toast.show({
        position: 'bottom',
        type: 'error',
        text1: 'Error',
        text2: error?.response?.data?.message || 'Failed to finalize purchase',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleNextFromCustomer = () => {
    if (validateCustomer()) {
      setCurrentStep('price');
    }
  };

  const handleNextFromPrice = () => {
    if (validatePrice()) {
      setCurrentStep('confirm');
    }
  };

  const handlePriceChange = (text: string) => {
    const cleaned = text.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    const formatted = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : cleaned;
    setFinalPrice(formatted);
    if (errors.price) {
      setErrors(prev => ({ ...prev, price: '' }));
    }
  };

  const renderProgressBar = () => {
    const steps = ['customer', 'price', 'confirm'];
    const currentIndex = steps.indexOf(currentStep);

    return (
      <View className="flex-row items-center justify-center mb-6 px-6">
        {steps.map((step, index) => (
          <View key={step} className="flex-row items-center">
            <View
              className={`w-10 h-10 rounded-full items-center justify-center ${
                index <= currentIndex ? 'bg-purple-600' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <Text className="text-white font-bold">{index + 1}</Text>
            </View>
            {index < steps.length - 1 && (
              <View className={`w-16 h-1 ${index < currentIndex ? 'bg-purple-600' : 'bg-gray-300 dark:bg-gray-600'}`} />
            )}
          </View>
        ))}
      </View>
    );
  };

  const renderCustomerStep = () => (
    <View className="px-6 pb-6">
      <Text className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Select Customer</Text>
      <Text className="text-sm text-gray-600 dark:text-gray-400 mb-6">Choose the customer purchasing this device</Text>

      <CustomerSelector
        selectedCustomerId={customerId?.toString() || ''}
        onSelect={value => {
          setCustomerId(parseInt(value));
          setErrors(prev => ({ ...prev, customer: '' }));
        }}
        isDark={isDark}
      />

      {errors.customer && (
        <View className="flex-row items-center mt-2">
          <FontAwesome name="exclamation-circle" size={14} color="#ef4444" />
          <Text className="text-sm text-red-500 ml-2">{errors.customer}</Text>
        </View>
      )}

      <Pressable
        onPress={() => setAddCustomerModalVisible(true)}
        className="mt-4 bg-gray-200 dark:bg-gray-700 rounded-xl py-3 items-center"
      >
        <View className="flex-row items-center">
          <FontAwesome name="plus" size={16} color={isDark ? '#D1D5DB' : '#4B5563'} />
          <Text className="text-base font-semibold text-gray-700 dark:text-gray-300 ml-2">Add New Customer</Text>
        </View>
      </Pressable>

      <View className="flex-row gap-3 mt-6">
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
            onPress={handleNextFromCustomer}
            disabled={loading || !customerId}
            className={`bg-purple-600 rounded-xl py-4 items-center ${!customerId || loading ? 'opacity-50' : ''}`}
          >
            <Text className="text-base font-semibold text-white">Next</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

  const renderPriceStep = () => (
    <View className="px-6 pb-6">
      <Text className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Set Final Price</Text>
      <Text className="text-sm text-gray-600 dark:text-gray-400 mb-6">
        Enter the final purchase price for this device
      </Text>

      {/* Price Range Info */}
      <View className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-4 mb-4">
        <Text className="text-sm font-semibold text-purple-700 dark:text-purple-300 mb-2">Acceptable Price Range</Text>
        <Text className="text-lg font-bold text-purple-600 dark:text-purple-400">
          ₹{minPrice.toLocaleString('en-IN')} - ₹{maxPrice.toLocaleString('en-IN')}
        </Text>
      </View>

      {/* Final Price Input */}
      <View className="mb-5">
        <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
          Final Purchase Price <Text className="text-red-500">*</Text>
        </Text>
        <View
          className={`flex-row items-center bg-gray-50 dark:bg-gray-900 rounded-xl border-2 ${
            errors.price ? 'border-red-500' : 'border-gray-200 dark:border-gray-700'
          }`}
        >
          <View className="px-4 border-r border-gray-200 dark:border-gray-700">
            <FontAwesome name="rupee" size={18} color={isDark ? '#9ca3af' : '#6b7280'} />
          </View>
          <TextInput
            className="flex-1 px-4 py-4 text-base text-gray-900 dark:text-white"
            placeholder="Enter final price"
            placeholderTextColor={isDark ? '#6b7280' : '#9ca3af'}
            value={finalPrice}
            onChangeText={handlePriceChange}
            keyboardType="decimal-pad"
            editable={!loading}
            maxLength={10}
          />
        </View>
        {errors.price && (
          <View className="flex-row items-center mt-2">
            <FontAwesome name="exclamation-circle" size={14} color="#ef4444" />
            <Text className="text-sm text-red-500 ml-2">{errors.price}</Text>
          </View>
        )}
      </View>

      {/* Price Preview */}
      {finalPrice && !errors.price && (
        <View className="bg-green-50 dark:bg-green-900/20 rounded-xl p-4 mb-4">
          <Text className="text-sm font-semibold text-green-700 dark:text-green-300 mb-1">Final Price</Text>
          <Text className="text-2xl font-bold text-green-600 dark:text-green-400">
            ₹{parseFloat(finalPrice).toLocaleString('en-IN')}
          </Text>
        </View>
      )}

      <View className="flex-row gap-3 mt-6">
        <View className="flex-1">
          <Pressable
            onPress={() => setCurrentStep('customer')}
            disabled={loading}
            className="bg-gray-200 dark:bg-gray-700 rounded-xl py-4 items-center"
          >
            <Text className="text-base font-semibold text-gray-700 dark:text-gray-300">Back</Text>
          </Pressable>
        </View>
        <View className="flex-1">
          <Pressable
            onPress={handleNextFromPrice}
            disabled={loading || !finalPrice}
            className={`bg-purple-600 rounded-xl py-4 items-center ${!finalPrice || loading ? 'opacity-50' : ''}`}
          >
            <Text className="text-base font-semibold text-white">Next</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

  const renderConfirmStep = () => (
    <View className="px-6 pb-6">
      <Text className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Confirm Purchase</Text>
      <Text className="text-sm text-gray-600 dark:text-gray-400 mb-6">Review and approve or reject this purchase</Text>

      {/* Summary Card */}
      <View className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4 mb-6">
        <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-3 uppercase">Purchase Summary</Text>
        <View className="space-y-2">
          <View className="flex-row justify-between py-2 border-b border-gray-200 dark:border-gray-700">
            <Text className="text-sm text-gray-600 dark:text-gray-400">Device</Text>
            <Text className="text-sm font-semibold text-gray-900 dark:text-white">{phoneName}</Text>
          </View>
          <View className="flex-row justify-between py-2 border-b border-gray-200 dark:border-gray-700">
            <Text className="text-sm text-gray-600 dark:text-gray-400">Final Price</Text>
            <Text className="text-lg font-bold text-purple-600 dark:text-purple-400">
              ₹{parseFloat(finalPrice).toLocaleString('en-IN')}
            </Text>
          </View>
          <View className="flex-row justify-between py-2">
            <Text className="text-sm text-gray-600 dark:text-gray-400">Customer ID</Text>
            <Text className="text-sm font-semibold text-gray-900 dark:text-white">#{customerId}</Text>
          </View>
        </View>
      </View>

      {/* Decision Buttons */}
      <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
        Purchase Decision <Text className="text-red-500">*</Text>
      </Text>
      <View className="flex-row gap-3 mb-4">
        <Pressable
          onPress={() => {
            setDecision('APPROVED');
            setRejectionReason('');
            setErrors(prev => ({ ...prev, reason: '' }));
          }}
          className={`flex-1 rounded-xl py-4 items-center border-2 ${
            decision === 'APPROVED'
              ? 'bg-green-50 dark:bg-green-900/20 border-green-500'
              : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700'
          }`}
        >
          <FontAwesome name="check-circle" size={24} color={decision === 'APPROVED' ? '#10b981' : '#6b7280'} />
          <Text
            className={`text-sm font-bold mt-2 ${
              decision === 'APPROVED' ? 'text-green-700 dark:text-green-300' : 'text-gray-600 dark:text-gray-400'
            }`}
          >
            Approve
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setDecision('REJECTED')}
          className={`flex-1 rounded-xl py-4 items-center border-2 ${
            decision === 'REJECTED'
              ? 'bg-red-50 dark:bg-red-900/20 border-red-500'
              : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700'
          }`}
        >
          <FontAwesome name="times-circle" size={24} color={decision === 'REJECTED' ? '#ef4444' : '#6b7280'} />
          <Text
            className={`text-sm font-bold mt-2 ${
              decision === 'REJECTED' ? 'text-red-700 dark:text-red-300' : 'text-gray-600 dark:text-gray-400'
            }`}
          >
            Reject
          </Text>
        </Pressable>
      </View>

      {/* Rejection Reason (if rejected) */}
      {decision === 'REJECTED' && (
        <View className="mb-4">
          <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
            Rejection Reason <Text className="text-red-500">*</Text>
          </Text>
          <TextInput
            className={`bg-gray-50 dark:bg-gray-900 rounded-xl border-2 px-4 py-3 text-base text-gray-900 dark:text-white ${
              errors.reason ? 'border-red-500' : 'border-gray-200 dark:border-gray-700'
            }`}
            placeholder="Enter reason for rejection"
            placeholderTextColor={isDark ? '#6b7280' : '#9ca3af'}
            value={rejectionReason}
            onChangeText={text => {
              setRejectionReason(text);
              setErrors(prev => ({ ...prev, reason: '' }));
            }}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            editable={!loading}
          />
          {errors.reason && (
            <View className="flex-row items-center mt-2">
              <FontAwesome name="exclamation-circle" size={14} color="#ef4444" />
              <Text className="text-sm text-red-500 ml-2">{errors.reason}</Text>
            </View>
          )}
        </View>
      )}

      <View className="flex-row gap-3 mt-6">
        <View className="flex-1">
          <Pressable
            onPress={() => setCurrentStep('price')}
            disabled={loading}
            className="bg-gray-200 dark:bg-gray-700 rounded-xl py-4 items-center"
          >
            <Text className="text-base font-semibold text-gray-700 dark:text-gray-300">Back</Text>
          </Pressable>
        </View>
        <View className="flex-1">
          <Pressable
            onPress={handleSubmit}
            disabled={loading || !decision}
            className={`${decision === 'APPROVED' ? 'bg-green-600' : 'bg-red-600'} rounded-xl py-4 items-center ${
              !decision || loading ? 'opacity-50' : ''
            }`}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text className="text-base font-semibold text-white">
                {decision === 'APPROVED' ? 'Approve Purchase' : 'Reject Purchase'}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );

  return (
    <>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose} statusBarTranslucent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
          <Pressable className="flex-1 bg-black/50 justify-center items-center px-4" onPress={handleClose}>
            <Pressable
              className="w-full max-w-2xl bg-white dark:bg-gray-800 rounded-3xl shadow-2xl max-h-[90%]"
              onPress={e => e.stopPropagation()}
            >
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Header */}
                <View className="bg-purple-600 dark:bg-purple-700 rounded-t-3xl px-6 py-3">
                  <View className="flex-row items-center justify-between mb-4">
                    <View className="flex-1">
                      <Text className="text-xl font-bold text-white">Finalize Purchase</Text>
                      <Text className="text-sm text-purple-100 mt-1">{phoneName}</Text>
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

                {/* Progress Bar */}
                {renderProgressBar()}

                {/* Content */}
                {currentStep === 'customer' && renderCustomerStep()}
                {currentStep === 'price' && renderPriceStep()}
                {currentStep === 'confirm' && renderConfirmStep()}
              </ScrollView>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Add Customer Modal */}
      <AddCustomerModal
        visible={addCustomerModalVisible}
        onClose={() => setAddCustomerModalVisible(false)}
        onCustomerAdded={newCustomerId => {
          setCustomerId(parseInt(newCustomerId));
          setAddCustomerModalVisible(false);
        }}
        isDark={isDark}
      />
    </>
  );
}
