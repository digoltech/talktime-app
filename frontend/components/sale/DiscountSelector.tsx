import { useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import { FontAwesome } from '@expo/vector-icons';
import { View, Text, Pressable, Modal, FlatList } from 'react-native';
import { notifyError } from '@/lib/toast';
import type { Discount, InventoryType } from '@/types/sale.types';
import api from '@/services/discountRequest.service';
import { useAuth } from '@/context/AuthContext';
import { DiscountRequestModal } from '@/components/sale/DiscountRequestModal';
import { Button } from '../ui/Button';

interface DiscountSelectorProps {
  isDark: boolean;
  selectedDiscount?: Discount;
  inventoryType: InventoryType | '';
  inventoryId: string;
  inventoryName?: string;
  storeId?: string;
  originalPrice?: number;
  phoneVariantId?: string | null;
  canCreateNew?: boolean;
  createDisabledReason?: string;
  pricingRoute?: string;
  onSelect: (discount?: Discount) => void;
}

export const DiscountSelector = ({
  inventoryType,
  isDark,
  onSelect,
  selectedDiscount,
  inventoryId,
  inventoryName,
  storeId,
  originalPrice,
  phoneVariantId,
  canCreateNew = true,
  createDisabledReason,
  pricingRoute,
}: DiscountSelectorProps) => {
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [requestModalVisible, setRequestModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const { accessToken } = useAuth();
  const router = useRouter();
  const canRequestNewDiscount = Boolean(inventoryType && inventoryId) && canCreateNew;

  // Fetch discount for given inventory
  const fetchDiscounts = async () => {
    if (!inventoryType || !inventoryId) return;
    setLoading(true);
    try {
      const response = await api.get(`/discountRequests/inventory/${inventoryId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: {
          inventoryType,
          inventoryId,
          phoneVariantId: phoneVariantId ? Number(phoneVariantId) : undefined,
        },
      });

      const dr = response.data.discountRequest;
      if (dr) {
        const effectivePrice =
          dr.modifiedPrice != null ? Number(dr.modifiedPrice) : Number(dr.requestedPrice);
        const discount: Discount = {
          id: Number(dr.id),
          requestId: Number(dr.id),
          linkedDiscountId: dr.discountId != null ? Number(dr.discountId) : undefined,
          discountType: 'FLAT',
          companyDiscount:
            Number(dr.originalPrice) - effectivePrice,
          shopDiscount: undefined,
          applicableTo: [dr.inventoryType],
          status: dr.status,
          // extra display fields (optional)
          originalPrice: Number(dr.originalPrice),
          requestedPrice: Number(dr.requestedPrice),
          modifiedPrice: dr.modifiedPrice != null ? Number(dr.modifiedPrice) : undefined,
          phoneVariantId: dr.phoneVariantId != null ? Number(dr.phoneVariantId) : undefined,
          store: dr.store,
          employee: dr.employee,
          createdAt: dr.createdAt,
        } as any;
        setDiscounts([discount]);
      } else {
        setDiscounts([]);
      }
    } catch (error: any) {
      if (error?.response?.status !== 404) {
        notifyError('Failed to load discounts', { title: 'Error' });
      }
      setDiscounts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (modalVisible && inventoryType && inventoryId) {
      fetchDiscounts();
    }
  }, [modalVisible, inventoryType, inventoryId, phoneVariantId, accessToken]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'APPROVED':
        return 'bg-green-100 text-green-700 dark:bg-green-800/40 dark:text-green-400';
      case 'REJECTED':
        return 'bg-red-100 text-red-700 dark:bg-red-800/40 dark:text-red-400';
      case 'PENDING':
        return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-800/40 dark:text-yellow-400';
      default:
        return 'bg-gray-100 text-gray-700 dark:bg-gray-800/40 dark:text-gray-300';
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <View>
      {/* Main trigger button */}
      <Pressable
        className="border border-gray-300 dark:border-gray-600 rounded-xl p-4 bg-gray-50 dark:bg-gray-800"
        onPress={() => setModalVisible(true)}
        disabled={!inventoryType || !inventoryId}
      >
        <Text
          className={`text-base ${
            selectedDiscount ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          {selectedDiscount
            ? `${selectedDiscount.status === 'MODIFIED' ? 'Modified' : selectedDiscount.discountType} (${
                selectedDiscount.companyDiscount || selectedDiscount.shopDiscount || 0
              }${selectedDiscount.discountType === 'PERCENTAGE' ? '%' : '₹'})`
            : 'Select Discount (Optional)'}
        </Text>
      </Pressable>
      {!canRequestNewDiscount && createDisabledReason ? (
        <View className="mt-2 rounded-xl border border-yellow-200 bg-yellow-50 p-3 dark:border-yellow-800 dark:bg-yellow-900/20">
          <Text className="text-xs font-medium text-yellow-800 dark:text-yellow-300">{createDisabledReason}</Text>
          {pricingRoute ? (
            <Pressable
              className="mt-2 self-start rounded-lg bg-yellow-600 px-3 py-2"
              onPress={() => router.push(pricingRoute as any)}
            >
              <Text className="text-xs font-semibold text-white">Add Pricing Now</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Modal for Discount List */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-t-2xl p-6 h-3/4">
            {/* Header */}
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-xl font-semibold text-gray-900 dark:text-white">Select Discount</Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <FontAwesome name="times" size={24} color={isDark ? '#D1D5DB' : '#4B5563'} />
              </Pressable>
            </View>

            {/* Default Option */}
            <Pressable
              className="p-4 border-b border-gray-200 dark:border-gray-700"
              onPress={() => {
                onSelect(undefined);
                setModalVisible(false);
              }}
            >
              <Text className="text-base font-medium text-gray-900 dark:text-white">No Discount</Text>
            </Pressable>

            {/* Discount List */}
            <FlatList
              data={discounts}
              keyExtractor={item => item.id.toString()}
              renderItem={({ item }) => (
                <View className="p-4 mb-3 rounded-2xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 shadow-sm">
                  <View className="flex-row justify-between items-center mb-2">
                    <Text className="text-lg font-semibold text-gray-900 dark:text-white">
                      {item.discountType} Discount
                    </Text>
                    <Text className={`text-xs font-bold px-3 py-1 rounded-full ${getStatusColor(item.status)}`}>
                      {item.status}
                    </Text>
                  </View>

                  <View className="flex-row justify-between mt-1">
                    <Text className="text-sm text-gray-700 dark:text-gray-300">Original Price</Text>
                    <Text className="text-sm font-semibold text-gray-900 dark:text-white">₹{item.originalPrice}</Text>
                  </View>

                  <View className="flex-row justify-between mt-1">
                    <Text className="text-sm text-gray-700 dark:text-gray-300">
                      {item.status === 'MODIFIED' ? 'Approved Price' : 'Requested'}
                    </Text>
                    <Text className="text-sm font-semibold text-gray-900 dark:text-white">
                      ₹{item.modifiedPrice ?? item.requestedPrice}
                    </Text>
                  </View>

                  <View className="flex-row justify-between mt-1">
                    <Text className="text-sm text-gray-700 dark:text-gray-300">Store</Text>
                    <Text className="text-sm text-gray-900 dark:text-white">{item.store?.name || '—'}</Text>
                  </View>

                  <View className="flex-row justify-between mt-1">
                    <Text className="text-sm text-gray-700 dark:text-gray-300">Employee</Text>
                    <Text className="text-sm text-gray-900 dark:text-white">{item.employee?.name || '—'}</Text>
                  </View>

                  <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                    Created on {formatDate(item.createdAt)}
                  </Text>

                  {/* Apply button only if approved/modified */}
                  {['APPROVED', 'MODIFIED'].includes(item.status) && (
                    <Button
                      title={item.status === 'MODIFIED' ? 'Apply Modified Price' : 'Apply Discount'}
                      size="small"
                      variant="primary"
                      style={{ marginTop: 12 }}
                      onPress={() => {
                        onSelect(item);
                        setModalVisible(false);
                      }}
                    />
                  )}
                  {!['APPROVED', 'MODIFIED'].includes(item.status) && (
                    <Text className="text-center text-xs text-gray-500 dark:text-gray-400 mt-3">
                      Discount cannot be applied until approved.
                    </Text>
                  )}
                </View>
              )}
              ListEmptyComponent={
                <Text className="text-gray-500 dark:text-gray-400 text-center mt-10">
                  No discount requests found for this item.
                </Text>
              }
              refreshing={loading}
              onRefresh={fetchDiscounts}
            />

            {/* Request new discount */}
            <Button
              title="Create New Discount"
              variant="secondary"
              size="small"
              onPress={() => {
                if (!canRequestNewDiscount) {
                  return;
                }
                setModalVisible(false);
                setRequestModalVisible(true);
              }}
              disabled={!canRequestNewDiscount}
              style={{ marginTop: 16 }}
            />
          </View>
        </View>
      </Modal>

      {/* Discount Request Modal */}
      <DiscountRequestModal
        visible={requestModalVisible}
        onClose={() => setRequestModalVisible(false)}
        inventoryType={inventoryType as InventoryType}
        inventoryId={inventoryId}
        inventoryName={inventoryName}
        storeId={storeId}
        originalPrice={originalPrice}
        phoneVariantId={phoneVariantId}
        canSubmit={canRequestNewDiscount}
        blockedReason={createDisabledReason}
        isDark={isDark}
        onSuccess={() => {
          setRequestModalVisible(false);
          setModalVisible(true);
          fetchDiscounts();
        }}
      />
    </View>
  );
};
