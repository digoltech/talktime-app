import { useState, useEffect, useMemo } from 'react';
import { useColorScheme } from 'nativewind';
import { FontAwesome, MaterialIcons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ScrollView, Pressable, View, Text, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { notifyError, notifySuccess } from '@/lib/toast';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';

import type { Sale } from '@/types/sale.types';
import type { DiscountRequestDetails } from '@/types/discountRequest.types';

import api from '@/services/sales.service';
import discountRequestApi from '@/services/discountRequest.service';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';

const InfoCard = ({
  icon,
  label,
  value,
  iconColor = '#8b5cf6',
}: {
  icon: any;
  label: string;
  value: string | number | null | undefined;
  iconColor?: string;
}) => {
  if (!value && value !== 0) return null;
  return (
    <View className="flex-row items-center bg-gray-50 dark:bg-gray-800 rounded-xl p-4 mb-3">
      <View className="w-10 h-10 rounded-full bg-violet-100 dark:bg-violet-900 items-center justify-center mr-3">
        <MaterialIcons name={icon} size={20} color={iconColor} />
      </View>
      <View className="flex-1">
        <Text className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{label}</Text>
        <Text className="text-sm font-semibold text-gray-900 dark:text-white">{value}</Text>
      </View>
    </View>
  );
};

const SectionHeader = ({ title, icon }: { title: string; icon: any }) => (
  <View className="flex-row items-center mb-4 mt-2">
    <MaterialIcons name={icon} size={22} color="#8b5cf6" />
    <Text className="text-lg font-bold text-gray-900 dark:text-white ml-2">{title}</Text>
  </View>
);

const StatusBadge = ({ status }: { status: string }) => {
  const getStatusColor = () => {
    switch (status) {
      case 'COMPLETED':
        return 'bg-emerald-100 dark:bg-emerald-900/30';
      case 'PENDING':
        return 'bg-amber-100 dark:bg-amber-900/30';
      case 'CANCELLED':
        return 'bg-red-100 dark:bg-red-900/30';
      default:
        return 'bg-gray-100 dark:bg-gray-800';
    }
  };

  const getTextColor = () => {
    switch (status) {
      case 'COMPLETED':
        return 'text-emerald-700 dark:text-emerald-300';
      case 'PENDING':
        return 'text-amber-700 dark:text-amber-300';
      case 'CANCELLED':
        return 'text-red-700 dark:text-red-300';
      default:
        return 'text-gray-700 dark:text-gray-300';
    }
  };

  return (
    <View className={`${getStatusColor()} px-4 py-2 rounded-full self-start`}>
      <Text className={`${getTextColor()} text-xs font-bold uppercase tracking-wider`}>{status}</Text>
    </View>
  );
};

const PriceCard = ({ label, amount, isProfit = false }: { label: string; amount: number; isProfit?: boolean }) => (
  <View className="flex-1 bg-gradient-to-br from-violet-50 to-purple-50 dark:from-gray-100 dark:to-gray-500 rounded-xl p-4 border border-violet-200 dark:border-gray-100">
    <Text className="text-xs font-medium text-gray-600 dark:text-gray-100 mb-1">{label}</Text>
    <Text
      className={`text-xl font-bold ${
        isProfit
          ? amount >= 0
            ? 'text-emerald-600 dark:text-gray-200'
            : 'text-red-600 dark:text-gray-200'
          : 'text-violet-700 dark:text-gray-200'
      }`}
    >
      ₹{amount.toLocaleString()}
    </Text>
  </View>
);

const AccessoryBadge = ({ name, available }: { name: string; available: boolean }) => (
  <View
    className={`flex-row items-center px-3 py-2 rounded-lg ${
      available ? 'bg-emerald-50 dark:bg-emerald-900/20' : 'bg-gray-100 dark:bg-gray-800'
    }`}
  >
    <MaterialIcons name={available ? 'check-circle' : 'cancel'} size={16} color={available ? '#10b981' : '#6b7280'} />
    <Text
      className={`ml-1 text-xs font-medium ${
        available ? 'text-emerald-700 dark:text-emerald-300' : 'text-gray-500 dark:text-gray-400'
      }`}
    >
      {name}
    </Text>
  </View>
);

export default function SaleProfileScreen() {
  const [sale, setSale] = useState<Sale | null>(null);
  const [appliedDiscountRequest, setAppliedDiscountRequest] = useState<DiscountRequestDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [isDeleteModalVisible, setDeleteModalVisible] = useState(false);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken } = useAuth();

  const handleCustomerPress = () => {
    if (sale?.customer) {
      router.push(`/(tabs)/sales/customers/CustomerProfile?id=${sale.customer.id}`);
    }
  };

  const handleUserPress = () => {
    if (sale?.employee) {
      router.push(`/(tabs)/users/UserProfile?id=${sale.employee.id}`);
    }
  };

  const handleInventoryPress = () => {
    if (sale?.inventory) {
      if (sale.inventoryType === 'OLD_PHONE') {
        router.push(`/(tabs)/oldPhone/OldPhoneProfile?id=${sale.inventory.id}`);
        return;
      }
      if (sale.inventoryType === 'NEW_PHONE') {
        const newPhoneId = sale.inventory?.newPhoneId || sale.inventory?.newPhone?.id || sale.inventory?.id;
        if (newPhoneId) {
          router.push(`/(tabs)/newPhone/NewPhoneProfile?id=${newPhoneId}`);
        }
      }
    }
  };

  useEffect(() => {
    const fetchSale = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/sales/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const saleData = response.data.sale;
        setSale(saleData);
        setAppliedDiscountRequest(null);

        if (!saleData.discount && saleData.inventoryType && saleData.inventoryId) {
          try {
            const discountResponse = await discountRequestApi.get(`/discountRequests/inventory/${saleData.inventoryId}`, {
              headers: { Authorization: `Bearer ${accessToken}` },
              params: {
                inventoryType: saleData.inventoryType,
                inventoryId: saleData.inventoryId,
                phoneVariantId: saleData.phoneVariantId || undefined,
              },
            });

            const request = discountResponse.data.discountRequest as DiscountRequestDetails | undefined;
            if (request && ['APPROVED', 'MODIFIED'].includes(request.status)) {
              const effectiveUnitPrice =
                request.modifiedPrice != null ? Number(request.modifiedPrice) : Number(request.requestedPrice);
              const expectedTotal = Math.max(effectiveUnitPrice * Number(saleData.quantity || 1), 0);

              if (Math.abs(Number(saleData.totalPrice) - expectedTotal) < 0.01) {
                setAppliedDiscountRequest(request);
              }
            }
          } catch (discountError: any) {
            if (discountError?.response?.status !== 404) {
              console.error('Failed to resolve applied discount request', discountError);
            }
          }
        }
      } catch (error: any) {
        notifyError('Failed to load sale details', { title: 'Error' });
        if (error.response?.status === 401) {
          router.push('/auth/login');
        } else {
          router.push('/(tabs)/sales');
        }
      } finally {
        setLoading(false);
      }
    };

    if (accessToken && id) {
      fetchSale();
    }
  }, [accessToken, id]);

  const netProfit = useMemo(() => {
    if (!sale || !sale.inventory?.finalPurchasePrice) return null;
    return sale.totalPrice - Number(sale.inventory.finalPurchasePrice);
  }, [sale]);

  const handleDelete = async () => {
    try {
      setDeleteLoading(true);
      await api.delete(`/sales/${id}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      notifySuccess('Sale Deleted', 'Sale deleted successfully');
      setDeleteModalVisible(false);
      router.push('/(tabs)/sales');
    } catch (error: any) {
      notifyError('Failed to delete sale', { title: 'Error' });
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) return <DetailSkeleton />;



  if (!sale) {
    return null;
  }

  const getInventoryName = () => {
    if (sale.inventoryType === 'OLD_PHONE' && sale.inventory) {
      const { brand, model } = sale.inventory;
      return `${brand} ${model}`;
    }
    if (sale.inventoryType === 'NEW_PHONE' && sale.inventory) {
      const source = sale.inventory.newPhone || sale.inventory;
      return `${source.brand || ''} ${source.model || ''}`.replace(/\s+/g, ' ').trim() || 'New Phone';
    }
    return sale.inventory?.name || 'Unknown Item';
  };

  const getInventorySpecs = () => {
    if (sale.inventoryType === 'OLD_PHONE' && sale.inventory) {
      const { ram, storage, color } = sale.inventory;
      return `${ram} • ${storage} • ${color}`;
    }
    if (sale.inventoryType === 'NEW_PHONE' && sale.inventory?.newPhone) {
      const { ram, storage, color } = sale.inventory;
      return [ram, storage, color].filter(Boolean).join(' • ') || null;
    }
    return null;
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      {/* Header */}
      <View className="bg-white dark:bg-gray-900 shadow-sm border-b border-gray-100 dark:border-gray-800">
        <View className="flex-row items-center justify-between px-4 py-4 pt-2">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 items-center justify-center active:bg-gray-200 dark:active:bg-gray-700"
          >
            <FontAwesome name="arrow-left" size={18} color={isDark ? '#D1D5DB' : '#4B5563'} />
          </Pressable>
          <View className="flex-1 items-center">
            <Text className="text-xl font-bold text-gray-900 dark:text-white">Sale Details</Text>
            <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">ID: #{sale.id}</Text>
          </View>
          <View className="w-10" />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} showsVerticalScrollIndicator={false} className="px-4">
        {/* Status & Date Card */}
        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-5 mt-4 mb-3">
          <View className="flex-row items-center justify-between mb-3">
            <StatusBadge status={sale.status} />
            <View className="items-end">
              <Text className="text-xs text-gray-500 dark:text-gray-400">Created</Text>
              <Text className="text-xs font-medium text-gray-700 dark:text-gray-300">
                {new Date(sale.createdAt).toLocaleDateString()}
              </Text>
              <Text className="text-xs text-gray-500 dark:text-gray-400">
                {new Date(sale.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          </View>
        </View>

        {/* Financial Summary */}
        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-5 mb-3">
          <SectionHeader title="Financial Summary" icon="account-balance-wallet" />

          <View className="flex-row gap-3 mb-3">
            <PriceCard label="Sale Price" amount={sale.totalPrice} />
            {sale.inventory?.finalPurchasePrice && (
              <PriceCard label="Purchase Price" amount={Number(sale.inventory.finalPurchasePrice)} />
            )}
          </View>

          {netProfit !== null && (
            <View className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 rounded-xl p-4 border-2 border-emerald-200 dark:border-emerald-800">
              <View className="flex-row items-center justify-between">
                <View>
                  <Text className="text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">Net Profit</Text>
                  <Text
                    className={`text-2xl font-bold ${
                      netProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    ₹{netProfit.toLocaleString()}
                  </Text>
                </View>
                <View
                  className={`w-12 h-12 rounded-full ${
                    netProfit >= 0 ? 'bg-emerald-100 dark:bg-emerald-800' : 'bg-red-100 dark:bg-red-800'
                  } items-center justify-center`}
                >
                  <MaterialIcons
                    name={netProfit >= 0 ? 'trending-up' : 'trending-down'}
                    size={28}
                    color={netProfit >= 0 ? '#10b981' : '#ef4444'}
                  />
                </View>
              </View>
            </View>
          )}

          {sale.discount && (
            <View className="mt-3 bg-amber-50 dark:bg-amber-900/20 rounded-xl p-3 border border-amber-200 dark:border-amber-800">
              <View className="flex-row items-center">
                <MaterialIcons name="local-offer" size={18} color="#f59e0b" />
                <Text className="text-xs font-semibold text-amber-700 dark:text-amber-300 ml-2">
                  Discount Applied: {sale.discount.companyDiscount || sale.discount.shopDiscount || 0}
                  {sale.discount.discountType === 'PERCENTAGE' ? '%' : '₹'}
                </Text>
              </View>
            </View>
          )}

          {!sale.discount && appliedDiscountRequest && (
            <View className="mt-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl p-3 border border-blue-200 dark:border-blue-800">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center flex-1 mr-3">
                  <MaterialIcons name="local-offer" size={18} color="#2563eb" />
                  <Text className="text-xs font-semibold text-blue-700 dark:text-blue-300 ml-2">
                    Applied via Discount Request #{appliedDiscountRequest.id}
                  </Text>
                </View>
                <Text className="text-xs font-bold text-blue-700 dark:text-blue-300">
                  ₹
                  {(
                    appliedDiscountRequest.modifiedPrice ?? appliedDiscountRequest.requestedPrice
                  ).toLocaleString()}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Product Information */}
        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-5 mb-3">
          <SectionHeader title="Product Details" icon="smartphone" />

          <View className="bg-violet-50 dark:bg-violet-900/20 rounded-xl p-4 mb-3 border border-violet-200 dark:border-violet-800">
            <Pressable onPress={handleInventoryPress} disabled={!sale.inventory}>
              <Text className="text-base font-bold text-gray-900 dark:text-white mb-1">{getInventoryName()}</Text>
              {getInventorySpecs() && (
                <Text className="text-sm text-gray-600 dark:text-gray-300">{getInventorySpecs()}</Text>
              )}
            </Pressable>
            {sale.inventory?.imei && (
              <View className="mt-3 flex-row items-center bg-white dark:bg-gray-800 rounded-lg p-2">
                <MaterialIcons name="qr-code" size={18} color="#8b5cf6" />
                <Text className="text-xs font-mono text-gray-700 dark:text-gray-300 ml-2">
                  IMEI: {sale.inventory.imei}
                </Text>
              </View>
            )}
          </View>

          {/* Accessories */}
          {sale.inventory?.accessories && (
            <View className="mb-3">
              <Text className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">Accessories</Text>
              <View className="flex-row flex-wrap gap-2">
                {sale.inventory.accessories.box !== undefined && (
                  <AccessoryBadge name="Box" available={sale.inventory.accessories.box} />
                )}
                {sale.inventory.accessories.charger !== undefined && (
                  <AccessoryBadge name="Charger" available={sale.inventory.accessories.charger} />
                )}
                {sale.inventory.accessories.usb !== undefined && (
                  <AccessoryBadge name="USB Cable" available={sale.inventory.accessories.usb} />
                )}
              </View>
            </View>
          )}

          <InfoCard icon="inventory" label="Quantity" value={sale.quantity} iconColor="#8b5cf6" />
        </View>

        {/* Parties Involved */}
        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-5 mb-3">
          <SectionHeader title="Transaction Parties" icon="people" />
          <Pressable onPress={handleCustomerPress} disabled={!sale.customer}>
            <InfoCard
              icon="person"
              label="Customer - Click to View Profile"
              value={`${sale.customer.name} • ${sale.customer.phoneNumber}`}
              iconColor="#10b981"
            />
          </Pressable>
          <Pressable onPress={handleUserPress} disabled={!sale.employee}>
            <InfoCard
              icon="badge"
              label="Sales Employee - Click to View Profile"
              value={sale.employee.name}
              iconColor="#3b82f6"
            />
          </Pressable>
          <InfoCard icon="store" label="Store Location -" value={sale.store.name} iconColor="#f59e0b" />
        </View>

        {/* Payment Information */}
        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-5 mb-3">
          <SectionHeader title="Payment Method" icon="payment" />

          <View className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 border border-blue-200 dark:border-blue-800">
            <View className="flex-row items-center">
              <View className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-800 items-center justify-center mr-3">
                <MaterialIcons
                  name={
                    sale.paymentMethod === 'CASH'
                      ? 'money'
                      : sale.paymentMethod === 'CARD'
                      ? 'credit-card'
                      : 'qr-code-2'
                  }
                  size={24}
                  color="#3b82f6"
                />
              </View>
              <View>
                <Text className="text-xs font-medium text-gray-600 dark:text-gray-400">Payment Type</Text>
                <Text className="text-base font-bold text-gray-900 dark:text-white">{sale.paymentMethod}</Text>
              </View>
            </View>

            {sale.paymentMethod === 'CARD' && sale.cardDetails && typeof sale.cardDetails === 'object' && (
              <View className="mt-4 pt-4 border-t border-blue-200 dark:border-blue-700">
                <Text className="text-xs font-bold text-gray-700 dark:text-gray-300 mb-3">Card Details</Text>
                <View className="space-y-2">
                  <View className="flex-row justify-between">
                    <Text className="text-xs text-gray-600 dark:text-gray-400">Card Holder</Text>
                    <Text className="text-xs font-semibold text-gray-900 dark:text-white">
                      {sale.cardDetails.cardHolderName}
                    </Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text className="text-xs text-gray-600 dark:text-gray-400">Card Number</Text>
                    <Text className="text-xs font-mono text-gray-900 dark:text-white">
                      •••• •••• •••• {sale.cardDetails.cardNumber.slice(-4)}
                    </Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text className="text-xs text-gray-600 dark:text-gray-400">Bank</Text>
                    <Text className="text-xs font-semibold text-gray-900 dark:text-white">
                      {sale.cardDetails.cardBank}
                    </Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text className="text-xs text-gray-600 dark:text-gray-400">Card Type</Text>
                    <Text className="text-xs font-semibold text-gray-900 dark:text-white">
                      {sale.cardDetails.cardType}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {sale.paymentMethod === 'UPI' && sale.upiId && (
              <View className="mt-4 pt-4 border-t border-blue-200 dark:border-blue-700">
                <View className="flex-row justify-between">
                  <Text className="text-xs text-gray-600 dark:text-gray-400">UPI ID</Text>
                  <Text className="text-xs font-mono text-gray-900 dark:text-white">{sale.upiId}</Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Action Buttons */}
        <View className="flex-column gap-6 mb-6">
          <Button
            title="Edit Sale"
            icon="pencil"
            variant="primary"
            size="small"
            onPress={() => router.push(`/(tabs)/sales/EditSale?id=${id}`)}
          />

          <Button
            title="Delete Sale"
            icon="trash"
            variant="danger"
            size="small"
            onPress={() => setDeleteModalVisible(true)}
          />
        </View>
      </ScrollView>

      <Modal
        animationType="fade"
        transparent
        visible={isDeleteModalVisible}
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <Pressable
          onPress={() => setDeleteModalVisible(false)}
          className="flex-1 justify-center items-center bg-black/50 px-4"
        >
          <Pressable onPress={() => {}} className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-sm shadow-xl">
            <View className="flex-row items-center">
              <View className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 items-center justify-center mr-4">
                <MaterialIcons name="warning" size={24} color="#ef4444" />
              </View>
              <View className="flex-1">
                <Text className="text-lg font-bold text-gray-900 dark:text-white">Confirm Deletion</Text>
                <Text className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  Are you sure you want to delete this sale? This action is irreversible.
                </Text>
              </View>
            </View>

            <View className="flex-row justify-end gap-3 mt-6">
              <View className="flex-1">
                <Button
                  title="Cancel"
                  variant="primary"
                  size="small"
                  onPress={() => setDeleteModalVisible(false)}
                  disabled={deleteLoading}
                />
              </View>
              <View className="flex-1">
                <Button
                  title={deleteLoading ? 'Deleting...' : 'Delete'}
                  variant="danger"
                  size="small"
                  onPress={handleDelete}
                  loading={deleteLoading}
                  disabled={deleteLoading}
                />
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
