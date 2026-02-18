import { useState, useEffect } from 'react';
import { useColorScheme } from 'nativewind';
import Toast from 'react-native-toast-message';
import { FontAwesome } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ScrollView, Pressable, View, Text, ActivityIndicator, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { DiscountRequestDetails, DiscountStatus } from '@/types/discountRequest.types';
import DiscountRequestReviewModal from '@/components/discountRequest/DiscountRequestReviewModal';

const getStatusConfig = (status: DiscountStatus) => {
  switch (status) {
    case DiscountStatus.APPROVED:
      return {
        bgColor: 'bg-emerald-50 dark:bg-emerald-900/20',
        textColor: 'text-emerald-700 dark:text-emerald-400',
        borderColor: 'border-emerald-200 dark:border-emerald-800',
        gradientColors: ['#10b981', '#059669'],
        icon: 'check-circle',
        label: 'Approved',
      };
    case DiscountStatus.REJECTED:
      return {
        bgColor: 'bg-red-50 dark:bg-red-900/20',
        textColor: 'text-red-700 dark:text-red-400',
        borderColor: 'border-red-200 dark:border-red-800',
        gradientColors: ['#ef4444', '#dc2626'],
        icon: 'times-circle',
        label: 'Rejected',
      };
    case DiscountStatus.MODIFIED:
      return {
        bgColor: 'bg-amber-50 dark:bg-amber-900/20',
        textColor: 'text-amber-700 dark:text-amber-400',
        borderColor: 'border-amber-200 dark:border-amber-800',
        gradientColors: ['#f59e0b', '#d97706'],
        icon: 'edit',
        label: 'Modified',
      };
    case DiscountStatus.PENDING:
    default:
      return {
        bgColor: 'bg-blue-50 dark:bg-blue-900/20',
        textColor: 'text-blue-700 dark:text-blue-400',
        borderColor: 'border-blue-200 dark:border-blue-800',
        gradientColors: ['#3b82f6', '#2563eb'],
        icon: 'clock-o',
        label: 'Pending',
      };
  }
};

const InfoRow = ({ label, value, icon }: { label: string; value: string; icon?: string }) => (
  <View className="flex-row items-center py-3 border-b border-gray-100 dark:border-gray-800">
    {icon && (
      <View className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/20 items-center justify-center mr-3">
        <FontAwesome name={icon as any} size={16} color={'#3b82f6'} />
      </View>
    )}
    <View className="flex-1">
      <Text className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-0.5">{label}</Text>
      <Text className="text-base font-semibold text-gray-900 dark:text-white">{value}</Text>
    </View>
  </View>
);

export default function DiscountRequestProfile() {
  const [discountRequest, setDiscountRequest] = useState<DiscountRequestDetails | null>(null);
  const [inventoryItem, setInventoryItem] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken, role } = useAuth();

  const fetchData = async () => {
    try {
      setLoading(true);
      const drResponse = await api.get(`/discountRequests/${id}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const dr = drResponse.data.discountRequest;
      setDiscountRequest(dr);

      let endpoint: string | null;
      let dataKey: string | undefined;
      switch (dr.inventoryType) {
        case 'NEW_PHONE':
          endpoint = `/newPhones/${dr.inventoryId}`;
          dataKey = 'newPhone';
          break;
        case 'OLD_PHONE':
          endpoint = `/oldPhones/${dr.inventoryId}`;
          dataKey = 'oldPhone';
          break;
        case 'OTHER_INVENTORY':
          endpoint = `/otherInventories/${dr.inventoryId}`;
          dataKey = 'otherInventory';
          break;
        default:
          endpoint = null;
      }

      if (endpoint && dataKey) {
        const invResponse = await api.get(endpoint, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        setInventoryItem(invResponse.data[dataKey] || invResponse.data);
      }
    } catch (error: any) {
      Toast.show({
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to load discount request details',
        type: 'error',
      });
      if (error.response?.status === 401) {
        router.push('/auth/login');
      } else {
        router.back();
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (accessToken && id) {
      fetchData();
    }
  }, [accessToken, id]);

  const handleDelete = async () => {
    try {
      setDeleteLoading(true);
      await api.delete(`/discountRequests/${id}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      Toast.show({
        text1: 'Success',
        text2: 'Discount request deleted successfully',
        type: 'success',
      });
      setDeleteModalVisible(false);
      router.push('/(tabs)/sales/discountRequest');
    } catch (error: any) {
      Toast.show({
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to delete discount request',
        type: 'error',
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleReviewSuccess = () => {
    fetchData(); // Refresh data after successful review
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950 items-center justify-center">
        <ActivityIndicator size="large" color={isDark ? '#60a5fa' : '#3b82f6'} />
        <Text className="text-gray-600 dark:text-gray-300 mt-4 text-base font-medium">Loading details...</Text>
      </SafeAreaView>
    );
  }

  if (!discountRequest) {
    return null;
  }

  const statusConfig = getStatusConfig(discountRequest.status);
  const discountAmount = discountRequest.originalPrice - discountRequest.requestedPrice;
  const discountPercent = discountRequest.originalPrice
    ? ((discountAmount / discountRequest.originalPrice) * 100).toFixed(1)
    : '0';

  const isAdminOrManager = role === 'ADMIN' || role === 'STORE_MANAGER';

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={['top']}>
      {/* Sticky Header with Gradient */}
      <Animated.View entering={FadeIn.duration(400)}>
        <LinearGradient
          colors={isDark ? ['#1f2937', '#111827'] : ['#ffffff', '#f9fafb']}
          className="pb-4 border-b border-gray-200 dark:border-gray-800"
          style={{ elevation: 3 }}
        >
          <View className="flex-row items-center justify-between px-5 pt-3">
            <Pressable
              onPress={() => router.back()}
              className="w-11 h-11 rounded-2xl bg-gray-100 dark:bg-gray-800 items-center justify-center active:opacity-70"
            >
              <FontAwesome name="arrow-left" size={18} color={isDark ? '#D1D5DB' : '#4B5563'} />
            </Pressable>
            <View className="flex-1 items-center px-4">
              <Text className="text-xl font-bold text-gray-900 dark:text-white">Request Details</Text>
              <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">#{id}</Text>
            </View>
            <View className="w-11" />
          </View>
        </LinearGradient>
      </Animated.View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }} className="flex-1">
        {/* Status Card */}
        <Animated.View entering={FadeInDown.delay(100).duration(400)} className="px-5 pt-6">
          <View
            className={`${statusConfig.bgColor} ${statusConfig.borderColor} border-2 rounded-3xl p-5 overflow-hidden`}
          >
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center gap-3">
                <View className="w-12 h-12 rounded-2xl bg-white dark:bg-gray-900 items-center justify-center">
                  <FontAwesome name={statusConfig.icon as any} size={24} color={statusConfig.gradientColors[0]} />
                </View>
                <View>
                  <Text className="text-xs font-medium text-gray-600 dark:text-gray-400">Status</Text>
                  <Text className={`text-2xl font-bold ${statusConfig.textColor}`}>{statusConfig.label}</Text>
                </View>
              </View>
            </View>
            <Text className="text-xs text-gray-600 dark:text-gray-400 mt-2">
              Created on{' '}
              {new Date(discountRequest.createdAt).toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>

            {discountRequest.adminComment && (
              <View className="mt-3">
                <Text className="text-xs font-medium text-gray-600 dark:text-gray-400">Admin Comment</Text>
                <Text className="text-sm text-gray-900 dark:text-white">{discountRequest.adminComment}</Text>
              </View>
            )}
          </View>
          <Animated.View entering={FadeInDown.delay(600).duration(400)} className="px-5 pt-8 gap-3">
            {discountRequest.status === 'PENDING' && isAdminOrManager && (
              <Pressable
                onPress={() => setReviewModalVisible(true)}
                className="bg-green-600 dark:bg-green-500 rounded-2xl py-4 px-6 flex-row items-center justify-center active:opacity-80"
              >
                <FontAwesome name="check-circle" size={18} color="#fff" />
                <Text className="text-white text-base font-bold ml-2">Review Request</Text>
              </Pressable>
            )}
          </Animated.View>
        </Animated.View>

        {/* Pricing Card - Highlighted */}
        <Animated.View entering={FadeInDown.delay(200).duration(400)} className="px-5 pt-5">
          <View className="bg-gradient-to-br from-blue-500 to-indigo-600 rounded-3xl p-6 overflow-hidden">
            <Text className="dark:text-white/80 text-gray-900 text-sm font-medium mb-4">Pricing Breakdown</Text>
            <View className="flex-row justify-between items-center mb-4">
              <View>
                <Text className="dark:text-white/70 text-gray-900 text-xs mb-1">Original Price</Text>
                <Text className="dark:text-white text-gray-900 text-2xl font-bold line-through">
                  ₹{discountRequest.originalPrice.toLocaleString()}
                </Text>
              </View>
              <FontAwesome name="long-arrow-right" size={24} color="rgba(255,255,255,0.5)" />
              <View>
                <Text className="dark:text-white/70 text-gray-900 text-xs mb-1">Requested Price</Text>
                <Text className="dark:text-white text-gray-900 text-2xl font-bold">
                  ₹{discountRequest.requestedPrice.toLocaleString()}
                </Text>
              </View>
            </View>
            {discountRequest.modifiedPrice && (
              <View className="bg-gray-900 dark:bg-white/70 rounded-2xl p-3 mb-4">
                <Text className="dark:text-white text-gray-900 text-xs mb-1">Modified Price (Final)</Text>
                <Text className="dark:text-white text-gray-900 text-xl font-bold">
                  ₹{discountRequest.modifiedPrice.toLocaleString()}
                </Text>
              </View>
            )}
            <View className="dark:bg-white/80 bg-white/80 rounded-2xl p-4 flex-row justify-between items-center">
              <Text className="dark:text-white text-gray-900 font-semibold">Total Discount</Text>
              <View className="items-end">
                <Text className="dark:text-white text-gray-900 text-lg font-bold">-{discountPercent}%</Text>
                <Text className="dark:text-white text-gray-900 text-sm">₹{discountAmount.toLocaleString()} off</Text>
              </View>
            </View>
          </View>
        </Animated.View>

        {/* Customer & Inventory Info */}
        <Animated.View entering={FadeInDown.delay(300).duration(400)} className="px-5 pt-5">
          <View className="bg-white dark:bg-gray-900 rounded-3xl overflow-hidden">
            <View className="bg-gray-50 dark:bg-gray-800/50 px-5 py-3 border-b border-gray-100 dark:border-gray-800">
              <Text className="text-sm font-bold text-gray-900 dark:text-white">Customer & Product</Text>
            </View>
            <View className="p-5">
              <InfoRow label="Customer Name" value={discountRequest.customerName || 'Not provided'} icon="user" />
              <InfoRow label="Inventory Type" value={discountRequest.inventoryType.replace(/_/g, ' ')} icon="cube" />
              <InfoRow label="Inventory ID" value={`#${discountRequest.inventoryId}`} icon="tag" />
              {(discountRequest.inventoryType === 'NEW_PHONE' || discountRequest.inventoryType === 'OLD_PHONE') && (
                <>
                  {inventoryItem?.brand && <InfoRow label="Brand" value={inventoryItem.brand} icon="mobile" />}
                  {inventoryItem?.model && <InfoRow label="Model" value={inventoryItem.model} />}
                  {inventoryItem?.color && <InfoRow label="Color" value={inventoryItem.color} icon="paint-brush" />}
                  {inventoryItem?.storage && <InfoRow label="Storage" value={inventoryItem.storage} icon="hdd-o" />}
                  {inventoryItem?.ram && <InfoRow label="RAM" value={inventoryItem.ram} icon="microchip" />}
                </>
              )}
              {discountRequest.inventoryType === 'OTHER_INVENTORY' && inventoryItem?.name && (
                <InfoRow label="Item Name" value={inventoryItem.name} icon="shopping-bag" />
              )}
            </View>
          </View>
        </Animated.View>

        {/* Store & Employee Info */}
        <Animated.View entering={FadeInDown.delay(400).duration(400)} className="px-5 pt-5">
          <View className="bg-white dark:bg-gray-900 rounded-3xl overflow-hidden">
            <View className="bg-gray-50 dark:bg-gray-800/50 px-5 py-3 border-b border-gray-100 dark:border-gray-800">
              <Text className="text-sm font-bold text-gray-900 dark:text-white">Location & Personnel</Text>
            </View>
            <View className="p-5">
              <InfoRow label="Store" value={discountRequest.store.name} icon="building" />
              <InfoRow label="Employee" value={discountRequest.employee.name} icon="user-circle" />
            </View>
          </View>
        </Animated.View>

        {/* Action Buttons */}
        <Animated.View entering={FadeInDown.delay(600).duration(400)} className="px-5 pt-8 gap-3">
          {discountRequest.status === 'PENDING' && isAdminOrManager && (
            <Pressable
              onPress={() => setReviewModalVisible(true)}
              className="bg-green-600 dark:bg-green-500 rounded-2xl py-4 px-6 flex-row items-center justify-center active:opacity-80"
            >
              <FontAwesome name="check-circle" size={18} color="#fff" />
              <Text className="text-white text-base font-bold ml-2">Review Request</Text>
            </Pressable>
          )}
          {discountRequest.status === 'PENDING' && (
            <Pressable
              onPress={() => router.push(`/(tabs)/sales/discountRequest/EditDiscountRequest?id=${id}`)}
              className="bg-blue-600 dark:bg-blue-500 rounded-2xl py-4 px-6 flex-row items-center justify-center active:opacity-80"
            >
              <FontAwesome name="pencil" size={18} color="#fff" />
              <Text className="text-white text-base font-bold ml-2">Edit Request</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => setDeleteModalVisible(true)}
            disabled={deleteLoading}
            className="bg-red-600 dark:bg-red-500 rounded-2xl py-4 px-6 flex-row items-center justify-center active:opacity-80"
          >
            {deleteLoading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <FontAwesome name="trash" size={18} color="#fff" />
                <Text className="text-white text-base font-bold ml-2">Delete Request</Text>
              </>
            )}
          </Pressable>
        </Animated.View>
      </ScrollView>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={deleteModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <View className="flex-1 bg-black/50 items-center justify-center px-5">
          <Animated.View
            entering={FadeInDown.duration(300)}
            className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-md"
          >
            <View className="flex-row items-center gap-2 mb-4">
              <FontAwesome name="exclamation-triangle" size={24} color={isDark ? '#f87171' : '#dc2626'} />
              <Text className="text-lg font-bold text-gray-900 dark:text-white">Confirm Deletion</Text>
            </View>
            <Text className="text-sm text-gray-600 dark:text-gray-300 mb-6">
              Are you sure you want to delete Discount Request #{id}? This action cannot be undone.
            </Text>
            <View className="flex-row justify-end gap-3">
              <Pressable
                onPress={() => setDeleteModalVisible(false)}
                className="bg-gray-200 dark:bg-gray-700 rounded-xl py-3 px-5 active:opacity-70"
              >
                <Text className="text-gray-900 dark:text-white font-semibold">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleDelete}
                disabled={deleteLoading}
                className="bg-red-600 dark:bg-red-500 rounded-xl py-3 px-5 active:opacity-70"
              >
                {deleteLoading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text className="text-white font-semibold">Delete</Text>
                )}
              </Pressable>
            </View>
          </Animated.View>
        </View>
      </Modal>

      {/* Review Modal */}
      {isAdminOrManager && (
        <DiscountRequestReviewModal
          visible={reviewModalVisible}
          onClose={() => setReviewModalVisible(false)}
          discountRequestId={id as string}
          onReviewSuccess={handleReviewSuccess}
        />
      )}

      <Toast />
    </SafeAreaView>
  );
}
