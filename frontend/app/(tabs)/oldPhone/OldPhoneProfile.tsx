import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import type { Customer } from '@/types/customer.types';

import { useAuth } from '@/context/AuthContext';
import { mapApiError } from '@/lib/errors/mapApiError';
import * as OP from '@/components/oldPhone/oldPhoneKit';
import { notifyError, notifySuccess } from '@/lib/toast';
import oldPhoneService from '@/services/oldPhone.service';
import customersService from '@/services/crm/customers.service';
import { uploadFilesToSupabaseStorage } from '@/lib/supabaseStorage';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';

type ViewMode = 'bought' | 'buy' | 'detail' | 'setPrice';

const CAME_WITH = ['Box', 'Charger', 'Old bill', 'Cover'] as const;
const PAY_MODES = [
  { icon: 'credit-card' as const, label: 'Cash', value: 'Cash' },
  { icon: 'grid' as const, label: 'UPI', value: 'UPI' },
  { icon: 'briefcase' as const, label: 'Bank', value: 'Bank' },
];

export default function OldPhoneProfile() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const phoneId = Array.isArray(id) ? id[0] : id;
  const { accessToken, role } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { height: screenHeight, width: screenWidth } = useWindowDimensions();
  const galleryRef = useRef<FlatList<string>>(null);

  const [phone, setPhone] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mode, setMode] = useState<ViewMode>('detail');
  const [submitting, setSubmitting] = useState(false);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  // Set price state (Manager)
  const [pricingMin, setPricingMin] = useState('');
  const [pricingMax, setPricingMax] = useState('');
  const [priceComment, setPriceComment] = useState('');

  // Buy state (Step 3 / 3)
  const [finalPrice, setFinalPrice] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerModal, setCustomerModal] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [aadhaarUrl, setAadhaarUrl] = useState('');
  const [panUrl, setPanUrl] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState<'aadhaar' | 'pan' | null>(null);
  const [cameWith, setCameWith] = useState<string[]>(['Box', 'Charger']);
  const [payMethod, setPayMethod] = useState('UPI');

  const load = useCallback(async () => {
    if (!accessToken || !phoneId) return;
    try {
      setLoading(true);
      setErrorMessage(null);
      const res = await oldPhoneService.getById<any>(phoneId, { accessToken });
      const data = res.data?.oldPhone ?? res.data?.data ?? res.data;
      setPhone(data);
      if (data) {
        setPricingMin(data.pricingMin ? String(Math.round(Number(data.pricingMin))) : '');
        setPricingMax(data.pricingMax ? String(Math.round(Number(data.pricingMax))) : '');
        setPriceComment(data.comment || '');
        const suggested =
          data.finalPurchasePrice && Number(data.finalPurchasePrice) > 0
            ? String(Math.round(Number(data.finalPurchasePrice)))
            : data.pricingMin
              ? String(Math.round(Number(data.pricingMin)))
              : '';
        setFinalPrice(suggested);
        if (data.customer) setSelectedCustomer(data.customer);
        if (data.paymentProof) setAadhaarUrl(data.paymentProof);
        if (data.purchaseReceipt) setPanUrl(data.purchaseReceipt);
      }
    } catch (error) {
      setErrorMessage(mapApiError(error, { action: 'Load old phone' }).message);
      notifyError(error, { fallbackMessage: 'Failed to load old phone details.' });
    } finally {
      setLoading(false);
    }
  }, [accessToken, phoneId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useEffect(() => {
    if (!customerModal || !accessToken) return;
    let active = true;
    const timer = setTimeout(() => {
      setLoadingCustomers(true);
      customersService
        .list<any>(
          { limit: 40, page: 1, ...(customerSearch.trim() ? { search: customerSearch.trim() } : {}) },
          { accessToken },
        )
        .then(res => {
          if (active) setCustomers((res.data?.data ?? []) as Customer[]);
        })
        .catch(() => {
          if (active) setCustomers([]);
        })
        .finally(() => {
          if (active) setLoadingCustomers(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [accessToken, customerModal, customerSearch]);

  const handleAssignPrice = async () => {
    const min = Number(pricingMin);
    const max = Number(pricingMax);
    if (!(min > 0) || !(max > 0) || min > max) {
      return notifyError('Enter a valid price range (Lowest ≤ Highest).', { title: 'Invalid Range' });
    }
    try {
      setSubmitting(true);
      await oldPhoneService.patch(
        `/oldPhones/assign-price/${phoneId}`,
        { comment: priceComment.trim() || undefined, pricingMax: max, pricingMin: min },
        undefined,
        { accessToken },
      );
      notifySuccess('Price sent to staff');
      await load();
      setMode('detail');
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to set price.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    try {
      setSubmitting(true);
      await oldPhoneService.patch(
        `/oldPhones/finalize/${phoneId}`,
        { comment: priceComment.trim() || 'Rejected by manager', status: 'REJECTED' },
        undefined,
        { accessToken },
      );
      notifySuccess('Old phone rejected');
      router.replace('/(tabs)/oldPhone');
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to reject old phone.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadId = async (docType: 'aadhaar' | 'pan') => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== 'granted') {
        return notifyError('Media library access is required.', { title: 'Permission needed' });
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        allowsMultipleSelection: false,
        mediaTypes: 'images',
        quality: 0.85,
      });
      if (res.canceled || !res.assets.length) return;
      const asset = res.assets[0];
      const detectedMime = asset.mimeType || asset.uri.match(/^data:([^;]+);/i)?.[1] || 'image/jpeg';
      setUploadingDoc(docType);
      const [url] = await uploadFilesToSupabaseStorage(
        [
          {
            fileName: asset.fileName,
            fileSize: asset.fileSize,
            localUri: asset.uri,
            mimeType: detectedMime,
          },
        ],
        {
          accessToken,
          bucket: 'old-phone-documents',
          fileNamePrefix: `customer-${docType}`,
          folder: 'old-phones/documents',
        },
      );
      if (url) {
        if (docType === 'aadhaar') setAadhaarUrl(url);
        else setPanUrl(url);
        notifySuccess(`${docType === 'aadhaar' ? 'Aadhaar' : 'PAN'} uploaded`);
      }
    } catch (error) {
      notifyError(error, { title: 'Upload failed' });
    } finally {
      setUploadingDoc(null);
    }
  };

  const handleFinalizeBuy = async () => {
    const paid = Number(finalPrice);
    if (!(paid > 0)) {
      return notifyError('Enter the final price paid.', { title: 'Invalid Price' });
    }
    const min = Number(phone?.pricingMin || 0);
    const max = Number(phone?.pricingMax || 0);
    if (!(min > 0 || max > 0)) {
      return notifyError('Manager must set a price range before buying.', { title: 'Price Not Set' });
    }
    if ((min > 0 && paid < min) || (max > 0 && paid > max)) {
      return notifyError(`Final price must be between ${OP.rupees(min)} and ${OP.rupees(max)}.`, {
        title: 'Price Out of Range',
      });
    }
    if (!selectedCustomer?.id) {
      return notifyError('Please select the customer.', { title: 'Customer Required' });
    }
    try {
      setSubmitting(true);
      await oldPhoneService.updateById(
        String(phoneId),
        {
          accessories: {
            box: cameWith.includes('Box'),
            charger: cameWith.includes('Charger'),
            cover: cameWith.includes('Cover'),
            oldBill: cameWith.includes('Old bill'),
          },
          ...(aadhaarUrl ? { paymentProof: aadhaarUrl } : {}),
          ...(panUrl ? { purchaseReceipt: panUrl } : {}),
        },
        undefined,
        { accessToken },
      );

      await oldPhoneService.patch(
        `/oldPhones/finalize/${phoneId}`,
        {
          comment: `Paid via ${payMethod}${cameWith.length ? ` · With: ${cameWith.join(', ')}` : ''}`,
          customerId: Number(selectedCustomer.id),
          finalPurchasePrice: paid,
          status: 'APPROVED',
        },
        undefined,
        { accessToken },
      );
      await load();
      setMode('bought');
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to complete purchase.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !phone) {
    return (
      <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <DetailSkeleton />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!phone) {
    return (
      <SafeAreaView className="flex-1 justify-center bg-[#F3F2F8] px-5 dark:bg-gray-950">
        <EmptyStateCard
          actionLabel={errorMessage ? 'Retry' : 'Go back'}
          description={errorMessage || 'Old phone record could not be found.'}
          icon={errorMessage ? 'alert-circle' : 'repeat'}
          iconBgClassName={errorMessage ? 'bg-[#FDECEC] dark:bg-red-950/50' : undefined}
          iconColor={errorMessage ? '#D93025' : undefined}
          onAction={() => {
            if (errorMessage) void load();
            else router.back();
          }}
          title={errorMessage ? 'Could not load old phone' : 'Phone not found'}
        />
      </SafeAreaView>
    );
  }

  const isManager = role === 'ADMIN' || role === 'STORE_MANAGER';
  const statusInfo = OP.getOldPhoneStatus(phone);
  const isPending = String(phone.purchaseStatus || 'PENDING').toUpperCase() === 'PENDING';
  const hasRange = Number(phone.pricingMin || 0) > 0 || Number(phone.pricingMax || 0) > 0;
  const photos: string[] = Array.isArray(phone.photos) ? phone.photos : [];
  const titleLine = [phone.brand, phone.storage, phone.color].filter(Boolean).join(' · ');

  // =========================================================================
  // VIEW 4: Phone bought confirmation (Mockup #7)
  // =========================================================================
  if (mode === 'bought') {
    const receipt = OP.formatReceiptCode(phone.id, phone.purchasedAt || phone.updatedAt);
    const shareText = `Old Phone Purchase Receipt ${receipt}\nPhone: ${phone.model} (${phone.storage || ''})\nPaid: ${OP.rupees(Number(finalPrice || 0))}\nPayment: ${payMethod}`;
    return (
      <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
        <View className="flex-1 justify-between px-5 pt-16 pb-6">
          <View className="items-center">
            <View className="h-20 w-20 items-center justify-center rounded-full bg-[#22C55E]">
              <Feather name="check" size={38} color="#FFFFFF" />
            </View>
            <Text className={`mt-5 text-[28px] font-extrabold ${OP.ink}`}>Phone bought</Text>
            <Text className={`mt-1.5 text-[14px] ${OP.muted}`}>
              {OP.rupees(Number(finalPrice || 0))} paid to {selectedCustomer?.name?.split(' ')[0] || 'Customer'} by{' '}
              {payMethod}
            </Text>

            <View style={OP.soft} className="mt-7 w-full rounded-[24px] bg-white px-5 dark:bg-gray-900">
              {[
                ['Phone', [phone.model, phone.storage].filter(Boolean).join(' · ')],
                ['Added to', 'Old phone stock'],
                ['Receipt', receipt],
              ].map(([k, v], idx) => (
                <View
                  key={k}
                  className={`flex-row items-center justify-between py-4 ${
                    idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                  }`}
                >
                  <Text className={`text-[14px] ${OP.muted}`}>{k}</Text>
                  <Text className={`text-[14px] font-bold ${OP.ink}`}>{v}</Text>
                </View>
              ))}
            </View>
          </View>

          <View>
            <Pressable
              onPress={() => void Linking.openURL(`https://wa.me/?text=${encodeURIComponent(shareText)}`)}
              style={OP.soft}
              className="mb-3 h-14 flex-row items-center justify-center rounded-full bg-[#5B4BFF]"
            >
              <Feather name="message-circle" size={18} color="#FFFFFF" />
              <Text className="ml-2 text-[15px] font-bold text-white">Share receipt on WhatsApp</Text>
            </Pressable>
            <View className="flex-row justify-between">
              <Pressable
                onPress={() => router.replace('/(tabs)/sales/add')}
                style={OP.soft}
                className="h-12 w-[48.5%] items-center justify-center rounded-full bg-white px-3 dark:bg-gray-900"
              >
                <Text numberOfLines={1} className={`text-[14px] font-bold ${OP.ink}`}>
                  Sell to new customer
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.replace('/(tabs)/oldPhone')}
                style={OP.soft}
                className="h-12 w-[48.5%] items-center justify-center rounded-full bg-white px-3 dark:bg-gray-900"
              >
                <Text numberOfLines={1} className={`text-[14px] font-bold ${OP.ink}`}>
                  Go home
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // =========================================================================
  // VIEW 3: Buy old phone 3 / 3 (Mockup #6)
  // =========================================================================
  if (mode === 'buy') {
    const toggleAccessory = (item: string) => {
      setCameWith(prev => (prev.includes(item) ? prev.filter(x => x !== item) : [...prev, item]));
    };

    return (
      <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
          <View className="flex-row items-center justify-between px-5 pt-3 pb-2">
            <Text onPress={() => setMode('detail')} className="w-14 text-[15px] font-bold text-[#5B4BFF]">
              Back
            </Text>
            <Text className={`text-[16px] font-extrabold ${OP.ink}`}>Buy old phone</Text>
            <Text className={`w-14 text-right text-[14px] font-bold ${OP.muted}`}>3 / 3</Text>
          </View>
          <View className="mx-5 mb-4 flex-row justify-between">
            {[1, 2, 3].map(s => (
              <View key={s} className="h-1 w-[32%] rounded-full bg-[#5B4BFF]" />
            ))}
          </View>

          <ScrollView
            contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 20 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Phone summary card */}
            <View style={OP.soft} className="mb-4 flex-row items-center rounded-[22px] bg-white p-4 dark:bg-gray-900">
              <View className="mr-3 h-11 w-11 items-center justify-center rounded-full bg-[#F3F2F8] dark:bg-gray-800">
                <Feather name="repeat" size={18} color="#5B4BFF" />
              </View>
              <View className="mr-2 min-w-0 flex-1">
                <Text numberOfLines={1} className={`text-[16px] font-bold ${OP.ink}`}>
                  {[phone.model, phone.storage].filter(Boolean).join(' · ')}
                </Text>
                <Text numberOfLines={1} className={`mt-0.5 text-[13px] ${OP.muted}`}>
                  {hasRange
                    ? `Allowed ${OP.rupees(phone.pricingMin)} – ${OP.rupees(phone.pricingMax)}`
                    : 'No price range set'}
                </Text>
              </View>
              <Text className={`text-[13px] font-semibold ${OP.muted}`}>
                {finalPrice ? OP.rupees(Number(finalPrice)) : 'None'}
              </Text>
            </View>

            {/* Final price paid */}
            <Text className={`mb-1.5 text-[13px] font-semibold ${OP.muted}`}>Final price paid (₹)</Text>
            <TextInput
              value={finalPrice}
              onChangeText={v => setFinalPrice(v.replace(/\D/g, ''))}
              placeholder="19500"
              placeholderTextColor="#9CA3AF"
              keyboardType="numeric"
              style={[OP.soft, { minWidth: 0 }]}
              className={`mb-4 h-[52px] rounded-[18px] border-2 border-[#5B4BFF] bg-white px-4 text-[16px] font-bold dark:bg-gray-900 ${OP.ink}`}
            />

            {/* Customer */}
            <Text className={`mb-1.5 text-[13px] font-semibold ${OP.muted}`}>Customer</Text>
            <Pressable
              onPress={() => setCustomerModal(true)}
              style={OP.soft}
              className="mb-4 h-[52px] flex-row items-center justify-between rounded-[18px] bg-white px-4 dark:bg-gray-900"
            >
              <Text
                numberOfLines={1}
                className={`flex-1 text-[15px] font-medium ${selectedCustomer ? OP.ink : OP.muted}`}
              >
                {selectedCustomer
                  ? `${selectedCustomer.name}${selectedCustomer.phoneNumber ? ` · ${OP.mask(selectedCustomer.phoneNumber)}` : ''}`
                  : 'Select customer'}
              </Text>
              <Feather name="chevron-right" size={18} color="#5B4BFF" />
            </Pressable>

            {/* Customer ID */}
            <Text className={`mb-2 text-[13px] font-semibold ${OP.muted}`}>Customer ID</Text>
            <View className="mb-4 flex-row justify-between">
              {[
                { key: 'aadhaar' as const, label: 'Aadhaar', url: aadhaarUrl },
                { key: 'pan' as const, label: 'PAN', url: panUrl },
              ].map(doc => {
                const uploaded = Boolean(doc.url);
                const busy = uploadingDoc === doc.key;
                return (
                  <Pressable
                    key={doc.key}
                    disabled={Boolean(uploadingDoc)}
                    onPress={() => void handleUploadId(doc.key)}
                    className={`h-[78px] w-[48.5%] flex-row items-center justify-center rounded-[20px] ${
                      uploaded
                        ? 'bg-[#E8F8EE] dark:bg-emerald-950/50'
                        : 'border-2 border-dashed border-[#D4D1E2] bg-white dark:border-gray-700 dark:bg-gray-900'
                    }`}
                  >
                    {busy ? (
                      <ActivityIndicator size="small" color="#5B4BFF" />
                    ) : (
                      <>
                        <Feather
                          name={uploaded ? 'check' : 'camera'}
                          size={17}
                          color={uploaded ? '#15803D' : '#8A869E'}
                        />
                        <Text className={`ml-2 text-[14px] font-bold ${uploaded ? 'text-[#15803D]' : OP.muted}`}>
                          {doc.label}
                        </Text>
                      </>
                    )}
                  </Pressable>
                );
              })}
            </View>

            {/* What came with it? */}
            <Text className={`mb-2 text-[13px] font-semibold ${OP.muted}`}>What came with it?</Text>
            <View className="mb-4 flex-row flex-wrap gap-2">
              {CAME_WITH.map(item => {
                const active = cameWith.includes(item);
                return (
                  <Pressable
                    key={item}
                    onPress={() => toggleAccessory(item)}
                    style={active ? undefined : OP.soft}
                    className={`rounded-full px-4 py-2 ${active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'}`}
                  >
                    <Text className={`text-[13px] font-bold ${active ? 'text-white' : OP.ink}`}>{item}</Text>
                  </Pressable>
                );
              })}
            </View>

            {/* How did you pay? */}
            <Text className={`mb-2 text-[13px] font-semibold ${OP.muted}`}>How did you pay?</Text>
            <View className="flex-row justify-between">
              {PAY_MODES.map(pm => {
                const active = payMethod === pm.value;
                return (
                  <Pressable
                    key={pm.value}
                    onPress={() => setPayMethod(pm.value)}
                    style={OP.soft}
                    className={`h-[78px] w-[31.5%] items-center justify-center rounded-[20px] border-2 bg-white dark:bg-gray-900 ${
                      active ? 'border-[#5B4BFF]' : 'border-transparent'
                    }`}
                  >
                    <Feather name={pm.icon} size={20} color={active ? '#5B4BFF' : isDark ? '#D1D5DB' : '#15121F'} />
                    <Text className={`mt-1.5 text-[13px] font-bold ${OP.ink}`}>{pm.label}</Text>
                    {active && (
                      <View className="absolute -right-1 -top-2 h-[18px] w-[18px] items-center justify-center rounded-full bg-[#5B4BFF]">
                        <Feather name="check" size={11} color="#FFFFFF" />
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View className="px-5 pb-4 pt-2">
            <Pressable
              disabled={submitting}
              onPress={() => void handleFinalizeBuy()}
              style={OP.soft}
              className="h-14 items-center justify-center rounded-full bg-[#5B4BFF]"
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text className="text-[16px] font-bold text-white">
                  Paid {OP.rupees(Number(finalPrice || 0))} · Add to stock
                </Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>

        {/* Customer Picker Modal */}
        <Modal visible={customerModal} transparent animationType="slide" onRequestClose={() => setCustomerModal(false)}>
          <View className="flex-1 justify-end bg-black/30">
            <Pressable className="flex-1" onPress={() => setCustomerModal(false)} />
            <View className="max-h-[75%] rounded-t-[28px] bg-[#F3F2F8] p-5 dark:bg-gray-950">
              <View className="mb-3 flex-row items-center justify-between">
                <Text className={`text-[18px] font-extrabold ${OP.ink}`}>Select customer</Text>
                <Text onPress={() => setCustomerModal(false)} className="text-[14px] font-bold text-[#5B4BFF]">
                  Close
                </Text>
              </View>
              <View
                style={OP.soft}
                className="mb-3 h-12 flex-row items-center rounded-full bg-white px-4 dark:bg-gray-900"
              >
                <Feather name="search" size={16} color="#6B6780" />
                <TextInput
                  value={customerSearch}
                  onChangeText={setCustomerSearch}
                  placeholder="Search customer name or phone"
                  placeholderTextColor="#9CA3AF"
                  style={{ minWidth: 0 }}
                  className={`ml-2 flex-1 text-[14px] ${OP.ink}`}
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
                        setSelectedCustomer(item);
                        setCustomerModal(false);
                      }}
                      style={OP.soft}
                      className="mb-2 flex-row items-center justify-between rounded-[18px] bg-white px-4 py-3 dark:bg-gray-900"
                    >
                      <View className="min-w-0 flex-1">
                        <Text numberOfLines={1} className={`text-[15px] font-bold ${OP.ink}`}>
                          {item.name}
                        </Text>
                        {!!item.phoneNumber && (
                          <Text className={`text-[12px] ${OP.muted}`}>{OP.mask(item.phoneNumber)}</Text>
                        )}
                      </View>
                      <Feather name="chevron-right" size={16} color="#C3C0D0" />
                    </Pressable>
                  )}
                  ListEmptyComponent={
                    <Text className={`py-6 text-center text-[13px] ${OP.muted}`}>No customers found.</Text>
                  }
                />
              )}
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  // =========================================================================
  // VIEW 2: Manager Set price (Mockup #5)
  // =========================================================================
  if (mode === 'setPrice') {
    return (
      <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
          <View className="flex-row items-center justify-between px-5 py-3">
            <OP.OldPhoneCircleButton
              accessibilityLabel="Back"
              icon="chevron-left"
              isDark={isDark}
              onPress={() => setMode('detail')}
            />
            <Text className={`text-[18px] font-extrabold ${OP.ink}`}>Set price</Text>
            <View className="w-11" />
          </View>

          <ScrollView
            contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 20 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Summary card */}
            <View style={OP.soft} className="mb-4 flex-row items-center rounded-[22px] bg-white p-4 dark:bg-gray-900">
              <View className="mr-3 h-11 w-11 items-center justify-center rounded-full bg-[#F3F2F8] dark:bg-gray-800">
                <Feather name="repeat" size={18} color="#5B4BFF" />
              </View>
              <View className="mr-2 min-w-0 flex-1">
                <Text numberOfLines={1} className={`text-[15px] font-bold ${OP.ink}`}>
                  {[phone.model, phone.storage].filter(Boolean).join(' · ')}
                </Text>
                <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${OP.muted}`}>
                  {[
                    phone.condition,
                    `from ${phone.addedBy?.name?.split(' ')[0] || 'Staff'}`,
                    OP.formatTimeAgo(phone.createdAt),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              <OP.OldPhoneStatusPill label="Waiting" showDot={false} tone="amber" />
            </View>

            {/* Photo strip */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
              {(photos.length > 0 ? photos : ['1', '2', '3', '4']).map((p, i) => (
                <Pressable
                  key={`${p}-${i}`}
                  disabled={photos.length === 0}
                  onPress={() => setPreviewIndex(i)}
                  style={OP.soft}
                  className="mr-3 h-24 w-20 items-center justify-center overflow-hidden rounded-[18px] bg-white dark:bg-gray-900"
                >
                  {photos.length > 0 ? (
                    <Image
                      source={{ uri: p }}
                      resizeMethod="resize"
                      style={{ height: '100%', width: '100%' }}
                      resizeMode="cover"
                    />
                  ) : (
                    <Feather name="image" size={20} color="#9CA3AF" />
                  )}
                </Pressable>
              ))}
            </ScrollView>

            {/* Cashify & We sell at */}
            <View className="mb-4 flex-row justify-between">
              <View style={OP.soft} className="w-[48.5%] rounded-[20px] bg-white p-4 dark:bg-gray-900">
                <Text className={`text-[13px] ${OP.muted}`}>Cashify</Text>
                <Text className={`mt-1 text-[20px] font-extrabold ${OP.ink}`}>
                  {phone.cashifyPrice ? OP.rupees(phone.cashifyPrice) : '—'}
                </Text>
              </View>
              <View style={OP.soft} className="w-[48.5%] rounded-[20px] bg-white p-4 dark:bg-gray-900">
                <Text className={`text-[13px] ${OP.muted}`}>We sell at</Text>
                <Text className={`mt-1 text-[20px] font-extrabold ${OP.ink}`}>
                  {phone.basePrice ? OP.rupees(phone.basePrice) : '—'}
                </Text>
              </View>
            </View>

            {/* Price range for staff */}
            <Text className={`mb-2.5 text-[15px] font-extrabold ${OP.ink}`}>Price range for staff</Text>
            <View className="mb-4 flex-row justify-between">
              <View className="w-[48.5%]">
                <Text className={`mb-1.5 text-[13px] font-semibold ${OP.muted}`}>Lowest (₹)</Text>
                <TextInput
                  value={pricingMin}
                  onChangeText={v => setPricingMin(v.replace(/\D/g, ''))}
                  placeholder="18000"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  style={[OP.soft, { minWidth: 0 }]}
                  className={`h-12 rounded-[18px] bg-white px-4 text-[15px] font-bold dark:bg-gray-900 ${OP.ink}`}
                />
              </View>
              <View className="w-[48.5%]">
                <Text className={`mb-1.5 text-[13px] font-semibold ${OP.muted}`}>Highest (₹)</Text>
                <TextInput
                  value={pricingMax}
                  onChangeText={v => setPricingMax(v.replace(/\D/g, ''))}
                  placeholder="21000"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  style={[OP.soft, { minWidth: 0 }]}
                  className={`h-12 rounded-[18px] border-2 border-[#5B4BFF] bg-white px-4 text-[15px] font-bold dark:bg-gray-900 ${OP.ink}`}
                />
              </View>
            </View>

            {/* Note for staff */}
            <Text className={`mb-1.5 text-[13px] font-semibold ${OP.muted}`}>Note for staff (optional)</Text>
            <View style={OP.soft} className="min-h-[92px] overflow-hidden rounded-[20px] bg-white p-4 dark:bg-gray-900">
              <TextInput
                value={priceComment}
                onChangeText={setPriceComment}
                placeholder="Check Face ID before paying"
                placeholderTextColor="#9CA3AF"
                multiline
                textAlignVertical="top"
                style={{ minWidth: 0, width: '100%' }}
                className={`min-h-[60px] text-[15px] ${OP.ink}`}
              />
            </View>
          </ScrollView>

          <View className="flex-row justify-between px-5 pb-4 pt-2">
            <Pressable
              disabled={submitting}
              onPress={() => void handleReject()}
              style={OP.soft}
              className="h-14 w-[48%] items-center justify-center rounded-full bg-[#FDECEC]"
            >
              <Text className="text-[16px] font-bold text-[#D93025]">Reject</Text>
            </Pressable>
            <Pressable
              disabled={submitting}
              onPress={() => void handleAssignPrice()}
              style={OP.soft}
              className="h-14 w-[48%] items-center justify-center rounded-full bg-[#5B4BFF]"
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text className="text-[16px] font-bold text-white">Send price</Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // =========================================================================
  // VIEW 1: Old phone detail (Mockup #4)
  // =========================================================================
  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <View className="flex-row items-center justify-between px-5 py-3">
        <OP.OldPhoneCircleButton
          accessibilityLabel="Back"
          icon="chevron-left"
          isDark={isDark}
          onPress={() => router.back()}
        />
        <Text className={`text-[18px] font-extrabold ${OP.ink}`}>Old phone</Text>
        <OP.OldPhoneCircleButton
          accessibilityLabel="Edit old phone"
          icon="edit-2"
          iconColor="#5B4BFF"
          isDark={isDark}
          onPress={() => router.push(`/(tabs)/oldPhone/EditOldPhone?id=${phone.id}`)}
        />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 20, paddingTop: 4 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero card */}
        <View style={OP.soft} className="mb-4 rounded-[24px] bg-white p-5 dark:bg-gray-900">
          <View className="flex-row items-start justify-between">
            <View className="mr-2 min-w-0 flex-1">
              <Text numberOfLines={1} className={`text-[13px] ${OP.muted}`}>
                {titleLine || phone.brand}
              </Text>
              <Text className={`mt-0.5 text-[24px] font-extrabold ${OP.ink}`}>{phone.model}</Text>
            </View>
            <OP.OldPhoneStatusPill label={statusInfo.label} showDot={statusInfo.showDot} tone={statusInfo.tone} />
          </View>

          {hasRange && (
            <View className="mt-4 rounded-[18px] bg-[#EEECFF] p-4 dark:bg-violet-950/40">
              <Text className="text-[13px] font-semibold text-[#5B4BFF]">You can pay between</Text>
              <Text className={`mt-1 text-[24px] font-extrabold ${OP.ink}`}>
                {OP.rupees(phone.pricingMin)} – {OP.rupees(phone.pricingMax)}
              </Text>
              <Text className={`mt-1 text-[12px] ${OP.muted}`}>
                {phone.comment ? `${phone.comment} · ` : ''}
                {OP.formatTimeAgo(phone.updatedAt)}
              </Text>
            </View>
          )}
        </View>

        {/* Photo strip */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
          {(photos.length > 0 ? photos : ['1', '2', '3', '4']).map((p, i) => (
            <Pressable
              key={`${p}-${i}`}
              disabled={photos.length === 0}
              onPress={() => setPreviewIndex(i)}
              style={OP.soft}
              className="mr-3 h-24 w-20 items-center justify-center overflow-hidden rounded-[18px] bg-white dark:bg-gray-900"
            >
              {photos.length > 0 ? (
                <Image
                  source={{ uri: p }}
                  resizeMethod="resize"
                  style={{ height: '100%', width: '100%' }}
                  resizeMode="cover"
                />
              ) : (
                <Feather name="image" size={20} color="#9CA3AF" />
              )}
            </Pressable>
          ))}
        </ScrollView>

        {/* Details card */}
        <View style={OP.soft} className="rounded-[24px] bg-white px-5 dark:bg-gray-900">
          {[
            ['IMEI', OP.formatImeiMasked(phone.imei)],
            ['Condition', phone.condition || 'Not added'],
            ['Customer', phone.customer?.name || 'Not linked'],
            ['Taken by', phone.addedBy?.name || 'Staff'],
            ['Cashify price', phone.cashifyPrice ? OP.rupees(phone.cashifyPrice) : 'Not added'],
          ].map(([k, v], idx) => (
            <View
              key={k}
              className={`flex-row items-center justify-between py-3.5 ${
                idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
              }`}
            >
              <Text className={`text-[14px] ${OP.muted}`}>{k}</Text>
              <Text className={`ml-4 flex-1 text-right text-[14px] font-bold ${OP.ink}`}>{v}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Bottom CTA */}
      {isPending && (
        <View className="px-5 pb-4 pt-2">
          {!hasRange ? (
            isManager ? (
              <Pressable
                onPress={() => setMode('setPrice')}
                style={OP.soft}
                className="h-14 items-center justify-center rounded-full bg-[#5B4BFF]"
              >
                <Text className="text-[16px] font-bold text-white">Set price</Text>
              </Pressable>
            ) : (
              <View style={OP.soft} className="h-14 items-center justify-center rounded-full bg-[#EEECFF] px-4">
                <Text className="text-[14px] font-bold text-[#5B4BFF]">Waiting for manager to set price range</Text>
              </View>
            )
          ) : (
            <View className="flex-row justify-between">
              {isManager && (
                <Pressable
                  onPress={() => setMode('setPrice')}
                  style={OP.soft}
                  className="h-14 w-[36%] items-center justify-center rounded-full bg-[#EEECFF]"
                >
                  <Text className="text-[15px] font-bold text-[#5B4BFF]">Set price</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => setMode('buy')}
                style={OP.soft}
                className={`h-14 items-center justify-center rounded-full bg-[#5B4BFF] ${isManager ? 'w-[61%]' : 'w-full'}`}
              >
                <Text className="text-[16px] font-bold text-white">Buy this phone</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}

      {/* Full-screen scrollable image viewer modal */}
      <Modal
        visible={previewIndex !== null && photos.length > 0}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewIndex(null)}
      >
        <SafeAreaView className="flex-1 bg-black/95">
          <View className="flex-row items-center justify-between px-5 py-3">
            <Text className="text-[14px] font-bold text-white">
              {previewIndex !== null ? `${previewIndex + 1} / ${photos.length}` : ''}
            </Text>
            <Pressable
              accessibilityLabel="Close preview"
              onPress={() => setPreviewIndex(null)}
              className="h-10 w-10 items-center justify-center rounded-full bg-white/15"
            >
              <Feather name="x" size={20} color="#FFFFFF" />
            </Pressable>
          </View>
          <FlatList
            ref={galleryRef}
            data={photos}
            horizontal
            pagingEnabled
            initialScrollIndex={previewIndex ?? 0}
            getItemLayout={(_, index) => ({ index, length: screenWidth, offset: screenWidth * index })}
            showsHorizontalScrollIndicator={false}
            keyExtractor={(uri, idx) => `${uri}-${idx}`}
            onMomentumScrollEnd={e => {
              const width = e.nativeEvent.layoutMeasurement.width || screenWidth;
              const nextIdx = Math.round(e.nativeEvent.contentOffset.x / width);
              setPreviewIndex(nextIdx);
            }}
            renderItem={({ item }) => (
              <View
                style={{ height: Math.max(320, screenHeight - 130), width: screenWidth }}
                className="items-center justify-center px-4"
              >
                <Image
                  source={{ uri: item }}
                  style={{ height: Math.round(screenHeight * 0.7), width: screenWidth - 32 }}
                  resizeMode="contain"
                />
              </View>
            )}
          />
          {photos.length > 1 && previewIndex !== null && (
            <View className="flex-row items-center justify-center gap-6 pb-5">
              <Pressable
                accessibilityLabel="Previous photo"
                disabled={previewIndex <= 0}
                onPress={() => {
                  const next = Math.max(0, previewIndex - 1);
                  setPreviewIndex(next);
                  galleryRef.current?.scrollToIndex({ animated: true, index: next });
                }}
                className={`h-11 w-11 items-center justify-center rounded-full bg-white/15 ${
                  previewIndex <= 0 ? 'opacity-30' : ''
                }`}
              >
                <Feather name="chevron-left" size={22} color="#FFFFFF" />
              </Pressable>
              <Pressable
                accessibilityLabel="Next photo"
                disabled={previewIndex >= photos.length - 1}
                onPress={() => {
                  const next = Math.min(photos.length - 1, previewIndex + 1);
                  setPreviewIndex(next);
                  galleryRef.current?.scrollToIndex({ animated: true, index: next });
                }}
                className={`h-11 w-11 items-center justify-center rounded-full bg-white/15 ${
                  previewIndex >= photos.length - 1 ? 'opacity-30' : ''
                }`}
              >
                <Feather name="chevron-right" size={22} color="#FFFFFF" />
              </Pressable>
            </View>
          )}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
