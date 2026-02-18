import { useState, useEffect } from 'react';
import { Modal, View, Text, TextInput, Pressable, ActivityIndicator } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import Toast from 'react-native-toast-message';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useColorScheme } from 'nativewind';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { DiscountRequestDetails, DiscountStatus } from '@/types/discountRequest.types';

interface DiscountRequestReviewModalProps {
  visible: boolean;
  onClose: () => void;
  discountRequestId: string;
  onReviewSuccess: () => void;
}

export default function DiscountRequestReviewModal({
  visible,
  onClose,
  discountRequestId,
  onReviewSuccess,
}: DiscountRequestReviewModalProps) {
  const [status, setStatus] = useState<DiscountStatus>(DiscountStatus.APPROVED);
  const [modifiedPrice, setModifiedPrice] = useState('');
  const [adminComment, setAdminComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [discountRequest, setDiscountRequest] = useState<DiscountRequestDetails | null>(null);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { accessToken } = useAuth();

  // Clean state on modal close
  useEffect(() => {
    if (!visible) {
      setStatus(DiscountStatus.APPROVED);
      setModifiedPrice('');
      setAdminComment('');
      setDiscountRequest(null);
      setLoading(false);
    }
  }, [visible]);

  useEffect(() => {
    const fetchDiscountRequest = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/discountRequests/${discountRequestId}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        setDiscountRequest(response.data.discountRequest);
      } catch (error: any) {
        Toast.show({
          text1: 'Error',
          text2: error.response?.data?.message || 'Failed to load discount request details',
          type: 'error',
        });
        onClose();
      } finally {
        setLoading(false);
      }
    };
    if (visible && accessToken && discountRequestId) {
      fetchDiscountRequest();
    }
  }, [visible, accessToken, discountRequestId]);

  const handleSubmit = async () => {
    if (status === DiscountStatus.MODIFIED && !modifiedPrice) {
      Toast.show({
        text1: 'Error',
        text2: 'Modified price is required for MODIFIED status',
        type: 'error',
      });
      return;
    }
    try {
      setLoading(true);
      const payload: any = { status };
      if (status === DiscountStatus.MODIFIED) {
        payload.modifiedPrice = parseFloat(modifiedPrice);
      }
      if (adminComment.trim()) {
        payload.adminComment = adminComment;
      }
      await api.patch(`/discountRequests/review/${discountRequestId}`, payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      Toast.show({
        text1: 'Success',
        text2: 'Discount request reviewed successfully',
        type: 'success',
      });
      onReviewSuccess();
      onClose();
    } catch (error: any) {
      Toast.show({
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to review discount request',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading || !discountRequest) {
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <View className="flex-1 bg-black/50 items-center justify-center px-5">
          <Animated.View
            entering={FadeInDown.duration(300)}
            className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-md"
          >
            <ActivityIndicator size="large" color={isDark ? '#60a5fa' : '#3b82f6'} />
            <Text className="text-gray-600 dark:text-gray-300 mt-4 text-base font-medium">Loading...</Text>
          </Animated.View>
        </View>
      </Modal>
    );
  }

  const discountAmount = discountRequest.originalPrice - discountRequest.requestedPrice;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 bg-black/40 items-center justify-center px-3">
        <Animated.View
          entering={FadeInDown.duration(300)}
          className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-md"
        >
          <Text className="text-lg font-bold text-gray-900 dark:text-white mb-1">Review Discount Request</Text>
          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-5 tracking-wide">
            Request ID: <Text className="font-medium">{discountRequestId}</Text>
          </Text>

          {/* Original Price */}
          <View className="mb-3">
            <Text className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Original Price</Text>
            <Text className="bg-gray-100 dark:bg-gray-800 rounded-xl px-4 py-3 text-gray-900 dark:text-white text-base font-semibold">
              ₹{discountRequest.originalPrice.toLocaleString()}
            </Text>
          </View>

          {/* Requested Discount Price */}
          <View className="mb-3">
            <Text className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Requested Price</Text>
            <Text className="bg-gray-100 dark:bg-gray-800 rounded-xl px-4 py-3 text-gray-900 dark:text-white text-base font-semibold">
              ₹{discountRequest.requestedPrice.toLocaleString()}
            </Text>
          </View>

          {/* Amount Less */}
          <View className="mb-3">
            <Text className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Discount Amount</Text>
            <Text className="bg-gray-100 dark:bg-gray-800 rounded-xl px-4 py-3 text-gray-900 dark:text-white text-base font-semibold">
              ₹{discountAmount.toLocaleString()}
            </Text>
          </View>

          {/* Edit Discount Price (Modified Price) */}
          {status === DiscountStatus.MODIFIED && (
            <View className="mb-3">
              <Text className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Set Modified Price (₹)</Text>
              <TextInput
                value={modifiedPrice}
                onChangeText={setModifiedPrice}
                keyboardType="numeric"
                placeholder="Enter modified price"
                placeholderTextColor={isDark ? '#9CA3AF' : '#6B7280'}
                className="bg-gray-100 dark:bg-gray-800 rounded-xl px-4 py-3 text-gray-900 dark:text-white font-semibold"
              />
            </View>
          )}

          {/* Status Selector */}
          <View className="mb-3">
            <Text className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Status</Text>
            <View className="rounded-xl bg-gray-100 dark:bg-gray-800">
              <Picker
                selectedValue={status}
                onValueChange={setStatus}
                style={{
                  color: isDark ? '#fff' : '#000',
                  backgroundColor: 'transparent',
                  minHeight: 45,
                }}
                dropdownIconColor={isDark ? '#60a5fa' : '#3b82f6'}
              >
                <Picker.Item label="Approved" value={DiscountStatus.APPROVED} />
                <Picker.Item label="Rejected" value={DiscountStatus.REJECTED} />
                <Picker.Item label="Modified" value={DiscountStatus.MODIFIED} />
              </Picker>
            </View>
          </View>

          {/* Admin Comment */}
          <View className="mb-5">
            <Text className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Admin Comment (optional)</Text>
            <TextInput
              value={adminComment}
              onChangeText={setAdminComment}
              placeholder="Add a comment"
              placeholderTextColor={isDark ? '#9CA3AF' : '#6B7280'}
              multiline
              numberOfLines={3}
              style={{ minHeight: 52, textAlignVertical: 'top' }}
              className="bg-gray-100 dark:bg-gray-800 rounded-xl px-4 py-3 text-gray-900 dark:text-white"
            />
          </View>

          <View className="flex-row justify-end gap-3">
            <Pressable
              onPress={onClose}
              className="bg-gray-100 dark:bg-gray-800 rounded-xl py-3 px-6 items-center justify-center"
            >
              <Text className="text-gray-900 dark:text-gray-100 font-semibold">Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleSubmit}
              disabled={loading}
              className={`rounded-xl py-3 px-6 items-center justify-center ${
                loading ? '' : 'bg-blue-600 dark:bg-blue-500'
              }`}
              style={{
                backgroundColor: loading ? (isDark ? '#334155' : '#E5E7EB') : undefined,
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? (
                <ActivityIndicator size="small" color={isDark ? '#fff' : '#fff'} />
              ) : (
                <Text className="text-white font-semibold">Submit Review</Text>
              )}
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
