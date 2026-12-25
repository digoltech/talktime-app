import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { Customer } from '@/types/customer.types';

import { useAuth } from '@/context/AuthContext';
import salesService from '@/services/sales.service';
import { notifyError, notifySuccess } from '@/lib/toast';
import * as D from '@/components/discountRequest/discountKit';
import customersService from '@/services/crm/customers.service';
import discountRequestService from '@/services/discountRequest.service';
import { DiscountRequestDetails, InventoryType } from '@/types/discountRequest.types';
import { useDiscountRequestRouteBase } from '@/components/discountRequest/useDiscountRequestRouteBase';

const REASONS = ['Old customer', 'Other shop cheaper', 'Buying 2+', 'Other'] as const;

const INVENTORY_TYPES = [
  { label: 'New Phone', value: InventoryType.NEW_PHONE },
  { label: 'Old Phone', value: InventoryType.OLD_PHONE },
];

interface PickerInventoryItem {
  id: number;
  ram?: string;
  name?: string;
  brand?: string;
  model?: string;
  color?: string;
  price?: number;
  stock?: number;
  storage?: string;
  storeId?: number;
  basePrice?: number;
  storeName?: string;
  totalStock?: number;
  purchaseStatus?: string;
  finalPurchasePrice?: number;
  store?: { id?: number; name?: string };
  variants?: { id: number; ram?: string; storage?: string; color?: string; price?: number; stock?: number }[];
}

export function AskDiscountScreen({ mode }: { mode: 'create' | 'edit' }) {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken, storeId: authStoreId } = useAuth();
  const { baseHref } = useDiscountRequestRouteBase();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const requestId = Array.isArray(id) ? id[0] : id;
  const isEdit = mode === 'edit';

  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);

  const [inventoryType, setInventoryType] = useState<InventoryType>(InventoryType.NEW_PHONE);
  const [inventoryId, setInventoryId] = useState('');
  const [phoneVariantId, setPhoneVariantId] = useState('');
  const [storeId, setStoreId] = useState(authStoreId ? String(authStoreId) : '');
  const [selectedTitle, setSelectedTitle] = useState('');
  const [selectedMeta, setSelectedMeta] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [requestedPrice, setRequestedPrice] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [reason, setReason] = useState<string>('Old customer');
  const [note, setNote] = useState('');

  const [inventoryModal, setInventoryModal] = useState(false);
  const [inventoryItems, setInventoryItems] = useState<PickerInventoryItem[]>([]);
  const [inventorySearch, setInventorySearch] = useState('');
  const [loadingInventory, setLoadingInventory] = useState(false);
  const [customerModal, setCustomerModal] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [loadingCustomers, setLoadingCustomers] = useState(false);

  useEffect(() => {
    if (!isEdit || !accessToken || !requestId) return;
    let active = true;

    const loadRequest = async () => {
      try {
        setLoading(true);
        const res = await discountRequestService.getById<any>(requestId, undefined, { accessToken });
        const dr = (res.data?.discountRequest ?? res.data?.data) as DiscountRequestDetails | undefined;
        if (!active || !dr) return;

        if (dr.status !== 'PENDING') {
          notifyError('Only pending discount requests can be edited.', { title: 'Error' });
          router.replace(baseHref as any);
          return;
        }

        setInventoryType(dr.inventoryType);
        setInventoryId(String(dr.inventoryId));
        setPhoneVariantId(dr.phoneVariantId ? String(dr.phoneVariantId) : '');
        setStoreId(String(dr.storeId));
        setOriginalPrice(String(dr.originalPrice));
        setRequestedPrice(String(dr.requestedPrice));
        setCustomerName(dr.customerName || '');
        setSelectedTitle(`Item #${dr.inventoryId}`);
        setSelectedMeta(
          dr.phoneVariant
            ? `${dr.phoneVariant.ram}/${dr.phoneVariant.storage} · ${dr.phoneVariant.color} · Price ${D.rupees(dr.originalPrice)}`
            : `Price ${D.rupees(dr.originalPrice)}`,
        );
      } catch (error) {
        notifyError(error, { fallbackMessage: 'Failed to load discount request.', title: 'Error' });
        router.replace(baseHref as any);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadRequest();
    return () => {
      active = false;
    };
  }, [accessToken, baseHref, isEdit, requestId, router]);

  const openCustomerPicker = async () => {
    setCustomerModal(true);
    if (!accessToken) return;
    try {
      setLoadingCustomers(true);
      const res = await customersService.list<any>(
        { limit: 50, page: 1, ...(customerSearch.trim() ? { search: customerSearch.trim() } : {}) },
        { accessToken },
      );
      setCustomers((res.data?.data ?? []) as Customer[]);
    } catch {
      setCustomers([]);
    } finally {
      setLoadingCustomers(false);
    }
  };

  useEffect(() => {
    if (!customerModal || !accessToken) return;
    const timer = setTimeout(() => {
      void customersService
        .list<any>(
          { limit: 50, page: 1, ...(customerSearch.trim() ? { search: customerSearch.trim() } : {}) },
          { accessToken },
        )
        .then(res => setCustomers((res.data?.data ?? []) as Customer[]))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [accessToken, customerModal, customerSearch]);

  useEffect(() => {
    if (!inventoryModal || !accessToken) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        setLoadingInventory(true);
        const isOld = inventoryType === InventoryType.OLD_PHONE;
        const endpoint = isOld ? '/oldPhones' : '/newPhones';
        const params = {
          limit: 30,
          page: 1,
          ...(inventorySearch.trim() ? { search: inventorySearch.trim() } : {}),
        };
        const res = await salesService.get<any>(endpoint, { params }, { accessToken });
        if (!active) return;

        const body = res.data;
        let items: PickerInventoryItem[] = [];
        if (Array.isArray(body)) items = body;
        else if (body?.oldPhones) items = body.oldPhones;
        else if (body?.newPhones) items = body.newPhones;
        else if (body?.data) items = body.data;
        else if (body?.results) items = body.results;
        else if (body?.items) items = body.items;

        setInventoryItems(items);
      } catch {
        if (active) setInventoryItems([]);
      } finally {
        if (active) setLoadingInventory(false);
      }
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [accessToken, inventoryModal, inventorySearch, inventoryType]);

  const handleInventorySelect = (selected: PickerInventoryItem) => {
    const firstVariant = selected.variants?.[0];
    setInventoryType(inventoryType === InventoryType.OLD_PHONE ? InventoryType.OLD_PHONE : InventoryType.NEW_PHONE);
    setInventoryId(String(selected.id));
    setPhoneVariantId(firstVariant?.id ? String(firstVariant.id) : '');
    const nextStoreId = selected.store?.id ?? selected.storeId;
    setStoreId(nextStoreId ? String(nextStoreId) : storeId);

    const price = Number(
      inventoryType === InventoryType.OLD_PHONE
        ? (selected.finalPurchasePrice ?? 0)
        : (firstVariant?.price ?? selected.basePrice ?? selected.price ?? 0),
    );
    setOriginalPrice(price > 0 ? String(price) : '');
    if (price > 0 && (!requestedPrice || Number(requestedPrice) >= price)) {
      setRequestedPrice(String(Math.max(1, price - 1000)));
    }

    const title =
      `${selected.brand || ''} ${selected.model || ''}`.replace(/\s+/g, ' ').trim() ||
      selected.name ||
      `Item #${selected.id}`;
    const specs = [
      firstVariant?.ram || selected.ram,
      firstVariant?.storage || selected.storage,
      firstVariant?.color || selected.color,
    ]
      .filter(Boolean)
      .join(' · ');
    setSelectedTitle(title);
    setSelectedMeta(
      [specs, price > 0 ? `Price ${D.rupees(price)}` : ''].filter(Boolean).join(' · ') || 'Tap to change item',
    );
    setInventoryModal(false);
  };

  const handleRequestedPriceChange = (val: string) => {
    const digits = val.replace(/[^\d]/g, '');
    if (!digits) {
      setRequestedPrice('');
      return;
    }
    const orig = Number(originalPrice);
    if (orig > 0 && Number(digits) >= orig) {
      notifyError(`Amount must be less than actual price (${D.rupees(orig)}).`, {
        title: 'Invalid Amount',
      });
      return;
    }
    setRequestedPrice(digits);
  };

  const savings = useMemo(
    () => D.formatDiscountPercent(Number(originalPrice || 0), Number(requestedPrice || 0)),
    [originalPrice, requestedPrice],
  );

  const handleSubmit = async () => {
    const orig = Number(originalPrice);
    const req = Number(requestedPrice);

    if (!inventoryId) {
      notifyError('Please select a phone or item first.', { title: 'Select Item' });
      return;
    }
    if (!storeId) {
      notifyError('Store ID is missing for this item.', { title: 'Missing Store' });
      return;
    }
    if (!(orig > 0) || !(req > 0) || req >= orig) {
      notifyError('Requested price must be positive and lower than list price.', { title: 'Invalid Price' });
      return;
    }

    const payload = {
      customerName: customerName.trim() || undefined,
      inventoryId: Number(inventoryId),
      inventoryType,
      originalPrice: orig,
      phoneVariantId: phoneVariantId ? Number(phoneVariantId) : undefined,
      requestedPrice: req,
      storeId: Number(storeId),
    };

    try {
      setSubmitting(true);
      if (isEdit && requestId) {
        await discountRequestService.patch(`/discountRequests/${requestId}`, payload, undefined, { accessToken });
        notifySuccess('Discount updated');
      } else {
        await discountRequestService.post('/discountRequests/add', payload, undefined, { accessToken });
        notifySuccess('Sent to manager');
      }
      router.replace(baseHref as any);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to submit discount request.', title: 'Error' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-[#F3F2F8] dark:bg-gray-950">
        <ActivityIndicator size="small" color="#5B4BFF" />
        <Text className={`mt-3 text-[13px] ${D.muted}`}>Loading request...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        {/* Top bar */}
        <View className="flex-row items-center justify-between px-4 py-3">
          <D.DiscountBackButton isDark={isDark} onPress={() => router.back()} />
          <Text className={`text-[18px] font-extrabold ${D.ink}`}>{isEdit ? 'Edit discount' : 'Ask discount'}</Text>
          <View className="w-11" />
        </View>

        <ScrollView
          contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 16, paddingTop: 4 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Phone / Item Selector Card */}
          <Pressable
            onPress={() => setInventoryModal(true)}
            style={D.soft}
            className="flex-row items-center rounded-[24px] bg-white p-4 dark:bg-gray-900"
          >
            <View className="h-11 w-11 items-center justify-center rounded-full bg-[#F3F2F8] dark:bg-gray-800">
              <Feather name="smartphone" size={20} color={isDark ? '#FFFFFF' : '#15121F'} />
            </View>
            <View className="ml-3 mr-2 min-w-0 flex-1">
              <Text numberOfLines={1} className={`text-[16px] font-bold ${D.ink}`}>
                {selectedTitle || 'Select phone or item'}
              </Text>
              <Text numberOfLines={1} className={`mt-0.5 text-[13px] ${D.muted}`}>
                {selectedMeta || 'Tap to pick from store inventory'}
              </Text>
            </View>
            <Text className={`text-[14px] font-semibold ${inventoryId ? 'text-[#5B4BFF]' : D.muted}`}>
              {inventoryId ? 'Change' : 'None'}
            </Text>
          </Pressable>

          {/* Customer Selector */}
          <Text className={`mb-1.5 mt-4 text-[13px] font-semibold ${D.muted}`}>Customer</Text>
          <Pressable
            onPress={() => void openCustomerPicker()}
            style={D.soft}
            className="h-[54px] flex-row items-center justify-between rounded-[20px] bg-white px-4 dark:bg-gray-900"
          >
            <Text
              numberOfLines={1}
              className={`min-w-0 flex-1 text-[15px] font-medium ${customerName ? D.ink : D.muted}`}
            >
              {customerName
                ? `${customerName}${customerPhone ? ` · ${D.mask(customerPhone)}` : ''}`
                : 'Select customer (optional)'}
            </Text>
            <Feather name="chevron-right" size={18} color="#5B4BFF" />
          </Pressable>

          {/* Customer Wants to Pay Card */}
          <View
            style={D.soft}
            className="mt-4 items-center overflow-hidden rounded-[24px] bg-white px-5 py-5 dark:bg-gray-900"
          >
            <Text className={`text-[13px] font-medium ${D.muted}`}>Customer wants to pay</Text>
            <View className="mt-1 w-full flex-row items-center justify-center overflow-hidden px-2">
              <Text className="text-[36px] font-extrabold text-[#5B4BFF]">₹</Text>
              <TextInput
                value={requestedPrice}
                onChangeText={handleRequestedPriceChange}
                placeholder="0"
                placeholderTextColor="#C3C0D0"
                keyboardType="numeric"
                style={{
                  flexShrink: 1,
                  maxWidth: '85%',
                  minWidth: 0,
                  width: Math.max(56, (requestedPrice.length || 1) * 24 + 16),
                }}
                className="text-center text-[36px] font-extrabold text-[#5B4BFF]"
              />
            </View>
            {savings.off > 0 ? (
              <Text className="mt-1 text-[13px] font-semibold">
                <Text className="font-bold text-[#D93025]">{D.rupees(savings.off)} off</Text>
                <Text className={D.muted}> · {savings.pct}%</Text>
              </Text>
            ) : (
              <Text className={`mt-1 text-[12px] ${D.muted}`}>
                {Number(originalPrice) > 0
                  ? `Enter amount less than ${D.rupees(Number(originalPrice))}`
                  : 'Enter amount lower than list price'}
              </Text>
            )}
          </View>

          {/* Why? Chips */}
          <Text className={`mb-2.5 mt-5 text-[13px] font-semibold ${D.muted}`}>Why?</Text>
          <View className="flex-row flex-wrap gap-y-2.5">
            {REASONS.map(item => (
              <D.DiscountPillChip key={item} active={reason === item} label={item} onPress={() => setReason(item)} />
            ))}
          </View>

          {/* Note (optional) */}
          <Text className={`mb-1.5 mt-5 text-[13px] font-semibold ${D.muted}`}>Note (optional)</Text>
          <View style={D.soft} className="min-h-[104px] overflow-hidden rounded-[22px] bg-white p-4 dark:bg-gray-900">
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Bought S21 from us last year"
              placeholderTextColor={isDark ? '#6B7280' : '#9CA3AF'}
              multiline
              textAlignVertical="top"
              style={{ minWidth: 0, width: '100%' }}
              className={`min-h-[72px] text-[15px] ${D.ink}`}
            />
          </View>
        </ScrollView>

        {/* Bottom Sticky CTA */}
        <View className="px-4 pb-4 pt-2">
          <Pressable
            disabled={submitting}
            onPress={() => void handleSubmit()}
            style={D.soft}
            className="h-14 flex-row items-center justify-center rounded-full bg-[#5B4BFF]"
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Feather name="send" size={18} color="#FFFFFF" />
                <Text className="ml-2 text-[16px] font-bold text-white">
                  {isEdit ? 'Update request' : 'Send to manager'}
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Inventory Picker Modal */}
      <Modal visible={inventoryModal} transparent animationType="slide" onRequestClose={() => setInventoryModal(false)}>
        <View className="flex-1 justify-end bg-black/30">
          <Pressable className="flex-1" onPress={() => setInventoryModal(false)} />
          <View className="max-h-[80%] rounded-t-[28px] bg-[#F3F2F8] p-5 dark:bg-gray-950">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${D.ink}`}>Select item</Text>
              <Pressable onPress={() => setInventoryModal(false)}>
                <Text className="text-[14px] font-bold text-[#5B4BFF]">Done</Text>
              </Pressable>
            </View>
            <View className="mb-3 flex-row gap-2">
              {INVENTORY_TYPES.map(opt => (
                <D.DiscountPillChip
                  key={opt.value}
                  active={inventoryType === opt.value}
                  equal
                  label={opt.label}
                  onPress={() => setInventoryType(opt.value)}
                />
              ))}
            </View>
            <View
              style={D.soft}
              className="mb-3 h-12 flex-row items-center rounded-full bg-white px-4 dark:bg-gray-900"
            >
              <Feather name="search" size={16} color="#6B6780" />
              <TextInput
                value={inventorySearch}
                onChangeText={setInventorySearch}
                placeholder="Search phone or model"
                placeholderTextColor="#9CA3AF"
                className={`ml-2 min-w-0 flex-1 text-[14px] ${D.ink}`}
              />
            </View>
            {loadingInventory ? (
              <ActivityIndicator size="small" color="#5B4BFF" className="my-6" />
            ) : (
              <FlatList
                data={inventoryItems}
                keyExtractor={item => String(item.id)}
                renderItem={({ item }) => {
                  const firstVariant = item.variants?.[0];
                  const itemTitle =
                    `${item.brand || ''} ${item.model || ''}`.replace(/\s+/g, ' ').trim() ||
                    item.name ||
                    `Item #${item.id}`;
                  const itemSpecs = [
                    firstVariant?.ram || item.ram,
                    firstVariant?.storage || item.storage,
                    firstVariant?.color || item.color,
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  const itemPrice = Number(
                    inventoryType === InventoryType.OLD_PHONE
                      ? (item.finalPurchasePrice ?? 0)
                      : (firstVariant?.price ?? item.basePrice ?? item.price ?? 0),
                  );
                  const stockVal = firstVariant?.stock ?? item.stock ?? item.totalStock;
                  const subText = [itemSpecs, stockVal != null ? `Stock ${stockVal}` : ''].filter(Boolean).join(' · ');

                  return (
                    <Pressable
                      onPress={() => handleInventorySelect(item)}
                      style={D.soft}
                      className="mb-2.5 flex-row items-center rounded-[20px] bg-white px-4 py-3.5 dark:bg-gray-900"
                    >
                      <View className="h-10 w-10 items-center justify-center rounded-full bg-[#F3F2F8] dark:bg-gray-800">
                        <Feather name="smartphone" size={18} color="#5B4BFF" />
                      </View>
                      <View className="ml-3 mr-2 min-w-0 flex-1">
                        <Text numberOfLines={1} className={`text-[15px] font-bold ${D.ink}`}>
                          {itemTitle}
                        </Text>
                        {!!subText && (
                          <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${D.muted}`}>
                            {subText}
                          </Text>
                        )}
                      </View>
                      <Text className="mr-1.5 text-[14px] font-extrabold text-[#5B4BFF]">
                        {itemPrice > 0 ? D.rupees(itemPrice) : '—'}
                      </Text>
                      <Feather name="chevron-right" size={16} color="#C3C0D0" />
                    </Pressable>
                  );
                }}
                ListEmptyComponent={
                  <Text className={`py-6 text-center text-[13px] ${D.muted}`}>No matching items found.</Text>
                }
              />
            )}
          </View>
        </View>
      </Modal>

      {/* Customer Picker Modal */}
      <Modal visible={customerModal} transparent animationType="slide" onRequestClose={() => setCustomerModal(false)}>
        <View className="flex-1 justify-end bg-black/30">
          <Pressable className="flex-1" onPress={() => setCustomerModal(false)} />
          <View className="max-h-[75%] rounded-t-[28px] bg-[#F3F2F8] p-5 dark:bg-gray-950">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${D.ink}`}>Select customer</Text>
              <Pressable onPress={() => setCustomerModal(false)}>
                <Text className="text-[14px] font-bold text-[#5B4BFF]">Done</Text>
              </Pressable>
            </View>
            <View
              style={D.soft}
              className="mb-3 h-12 flex-row items-center rounded-full bg-white px-4 dark:bg-gray-900"
            >
              <Feather name="search" size={16} color="#6B6780" />
              <TextInput
                value={customerSearch}
                onChangeText={val => {
                  setCustomerSearch(val);
                  setCustomerName(val);
                  setCustomerPhone('');
                }}
                placeholder="Search or enter customer name"
                placeholderTextColor="#9CA3AF"
                className={`ml-2 min-w-0 flex-1 text-[14px] ${D.ink}`}
              />
            </View>
            {loadingCustomers ? (
              <ActivityIndicator size="small" color="#5B4BFF" className="my-6" />
            ) : (
              <FlatList
                data={customers}
                keyExtractor={item => String(item.id)}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => {
                      setCustomerName(item.name);
                      setCustomerPhone(item.phoneNumber || '');
                      setCustomerModal(false);
                    }}
                    className="mb-2 flex-row items-center justify-between rounded-2xl bg-white px-4 py-3 dark:bg-gray-900"
                  >
                    <View className="min-w-0 flex-1">
                      <Text numberOfLines={1} className={`text-[15px] font-bold ${D.ink}`}>
                        {item.name}
                      </Text>
                      <Text className={`text-[12px] ${D.muted}`}>{D.mask(item.phoneNumber)}</Text>
                    </View>
                    <Feather name="chevron-right" size={16} color="#5B4BFF" />
                  </Pressable>
                )}
                ListEmptyComponent={
                  <Text className={`py-6 text-center text-[13px] ${D.muted}`}>
                    No matching customers. Tap Done to use typed name.
                  </Text>
                }
              />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
