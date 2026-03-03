import { useState, useEffect } from 'react';
import { useColorScheme } from 'nativewind';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { View, Text, ActivityIndicator, ScrollView, Image, Pressable, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { notifyError, notifySuccess } from '@/lib/toast';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';

import api from '@/services/oldPhone.service';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { AddPricingModal } from '@/components/oldPhone/AddPricingModal';
import { AddPurchaseModal } from '@/components/oldPhone/AddPurchaseModal';

interface OldPhone {
  id: number;
  imei: string | null;
  brand: string;
  model: string;
  color: string | null;
  storage: string | null;
  ram: string | null;
  condition: string | null;
  photos: string[];
  cashifyForm1: any | null;
  cashifyForm2: any | null;
  cashifyForm3: any | null;
  cashifyForm4: any | null;
  cashifyPrice: number | null;
  accessories: any | null;
  basePrice: number | null;
  pricingMin: string | null;
  pricingMax: string | null;
  finalPurchasePrice: string | null;
  purchaseReceipt: string | null;
  paymentProof: string | null;
  purchaseStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  isPurchased: boolean;
  purchasedAt: string | null;
  createdAt: string;
  updatedAt: string;
  store: { id: number; name: string };
  addedBy: { id: number; name: string };
  boughtBy: { id: number; name: string } | null;
  customer: { id: number; name: string } | null;
}

const parseDocumentUris = (documentValue: string | null) =>
  (documentValue || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

/** Routes (adjust if your app uses different paths) */
const CUSTOMER_PROFILE_ROUTE = '/(tabs)/sales/customers/CustomerProfile';
const USER_PROFILE_ROUTE = '/(tabs)/users/UserProfile';

// Reusable Components
function SectionHeader({ title, icon }: { title: string; icon: string }) {
  return (
    <View className="flex-row items-center mb-4 px-2">
      <FontAwesome name={icon as any} size={16} color="#8b5cf6" />
      <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 ml-2 tracking-wider uppercase">{title}</Text>
    </View>
  );
}

function InfoCard({ children, noPadding = false }: { children: React.ReactNode; noPadding?: boolean }) {
  return (
    <View className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-700">
      {noPadding ? children : <View className="px-6 py-4">{children}</View>}
    </View>
  );
}

function InfoRow({
  label,
  value,
  isLast = false,
  valueColor = 'text-gray-900 dark:text-white',
  onPress,
  isLink = false,
}: {
  label: string;
  value: string | number;
  isLast?: boolean;
  valueColor?: string;
  onPress?: () => void;
  isLink?: boolean;
}) {
  const content = (
    <View
      className={`flex-row justify-between items-center py-3 ${
        !isLast && 'border-b border-gray-100 dark:border-gray-700'
      }`}
    >
      <Text className="text-sm text-gray-500 dark:text-gray-400">{label}</Text>
      <Text
        className={[
          'text-base font-semibold max-w-[60%] text-right',
          valueColor,
          isLink ? 'text-indigo-600 dark:text-indigo-400 underline' : '',
        ].join(' ')}
        numberOfLines={2}
      >
        {value || 'N/A'}
      </Text>
    </View>
  );

  if (onPress && isLink) {
    return (
      <Pressable onPress={onPress} accessibilityRole="link">
        {content}
      </Pressable>
    );
  }
  return content;
}

function BooleanIndicator({ label, value }: { label: string; value: boolean }) {
  return (
    <View className="flex-row justify-between items-center py-3">
      <Text className="text-sm text-gray-500 dark:text-gray-400">{label}</Text>
      <View className="flex-row items-center">
        <FontAwesome name={value ? 'check-circle' : 'times-circle'} size={18} color={value ? '#10b981' : '#ef4444'} />
        <Text
          className={`text-base font-semibold ml-2 ${
            value ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
          }`}
        >
          {value ? 'Yes' : 'No'}
        </Text>
      </View>
    </View>
  );
}

function AssessmentCard({
  title,
  icon,
  color,
  children,
}: {
  title: string;
  icon: string;
  color: string;
  children: React.ReactNode;
}) {
  const bgColorMap: Record<string, string> = {
    purple: 'bg-purple-50 dark:bg-purple-900/20',
    blue: 'bg-blue-50 dark:bg-blue-900/20',
    amber: 'bg-amber-50 dark:bg-amber-900/20',
    green: 'bg-green-50 dark:bg-green-900/20',
  };

  const iconColorMap: Record<string, string> = {
    purple: '#8b5cf6',
    blue: '#3b82f6',
    amber: '#f59e0b',
    green: '#10b981',
  };

  return (
    <View className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-700 mb-4">
      <View className={`px-6 py-4 ${bgColorMap[color]} rounded-t-2xl`}>
        <View className="flex-row items-center">
          <View className="w-10 h-10 rounded-full bg-white dark:bg-gray-800 items-center justify-center shadow-sm">
            <FontAwesome name={icon as any} size={20} color={iconColorMap[color]} />
          </View>
          <Text className="text-lg font-bold text-gray-900 dark:text-white ml-3">{title}</Text>
        </View>
      </View>
      <View className="px-6 py-4">{children}</View>
    </View>
  );
}

function ConditionBadge({ condition }: { condition: string }) {
  const isGood = condition === 'none' || condition === 'intact';
  return (
    <View className="flex-row items-center">
      <View className={`w-2 h-2 rounded-full mr-2 ${isGood ? 'bg-green-500' : 'bg-amber-500'}`} />
      <Text className="text-base text-gray-900 dark:text-white capitalize">{condition}</Text>
    </View>
  );
}

export default function OldPhoneProfile() {
  const [phone, setPhone] = useState<OldPhone | null>(null);
  const [loading, setLoading] = useState(true);
  const [pricingModalVisible, setPricingModalVisible] = useState(false);
  const [purchaseModalVisible, setPurchaseModalVisible] = useState(false);
  const [previewImageUri, setPreviewImageUri] = useState<string | null>(null);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken } = useAuth();
  const isPurchasePending = phone?.purchaseStatus === 'PENDING';

  const fetchPhone = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/oldPhones/${id}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      setPhone(response.data.oldPhone);
      notifySuccess('Phone Loaded', 'Phone details retrieved successfully');
    } catch (error: any) {
      console.error('Phone Fetch Error:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
      });
      notifyError('Failed to load phone details.', { title: 'Error' });
      if (error.response?.status === 401) {
        router.push('/auth/login');
      } else {
        router.push('/(tabs)/oldPhone');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (accessToken && id) {
      fetchPhone();
    } else {
      notifyError('Please log in to view phone details.', { title: 'Authentication Error' });
      router.push('/auth/login');
    }
  }, [accessToken, id]);

  const handlePricingSuccess = () => {
    fetchPhone(); // Refresh phone data after pricing is added
  };

  // Check if pricing is pending
  const isPricingPending =
    !phone?.pricingMin || !phone?.pricingMax || phone?.pricingMin === '0' || phone?.pricingMax === '0';

  if (loading) return <DetailSkeleton />;



  if (!phone) {
    return null;
  }

  return (
    <ScrollView className="flex-1 bg-gray-100 dark:bg-gray-900">
      <SafeAreaView className="flex-1">
        {/* Enhanced Header Section */}
        <View className="relative bg-gradient-to-b from-purple-100 to-transparent dark:from-purple-900/30 px-6 pt-6 pb-8">

          <View className="items-center">
            {/* Enhanced Image Display */}
            <View className="relative">
              {phone.photos.length > 0 ? (
                <Image
                  source={{ uri: phone.photos[0] }}
                  className="w-44 h-44 rounded-3xl shadow-2xl"
                  style={{
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 10 },
                    shadowOpacity: 0.3,
                    shadowRadius: 20,
                  }}
                />
              ) : (
                <View className="w-44 h-44 rounded-3xl bg-gradient-to-br from-purple-100 to-blue-100 dark:from-purple-900 dark:to-blue-900 items-center justify-center shadow-2xl">
                  <FontAwesome name="mobile" size={80} color="#8b5cf6" />
                </View>
              )}

              {/* Photo Count Badge */}
              {phone.photos.length > 1 && (
                <View className="absolute bottom-2 right-2 bg-purple-600 rounded-full px-3 py-1">
                  <Text className="text-white text-xs font-bold">+{phone.photos.length - 1}</Text>
                </View>
              )}
            </View>

            {/* Device Name */}
            <Text className="text-3xl font-bold text-gray-900 dark:text-white mt-6 text-center">
              {phone.brand} {phone.model}
            </Text>

            {/* Configuration Badge */}
            <View className="mt-3 bg-gray-200 dark:bg-gray-700 rounded-full px-4 py-2">
              <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                {phone.ram} • {phone.storage} • {phone.color}
              </Text>
            </View>

            {/* Store Info */}
            <View className="mt-3 flex-row items-center">
              <FontAwesome name="map-marker" size={14} color="#8b5cf6" />
              <Text className="text-sm text-gray-600 dark:text-gray-400 ml-2">
                {phone.store.name} Store (ID: {phone.store.id})
              </Text>
            </View>

            {/* Status Badge */}
            <View
              className={`mt-4 px-6 py-2 rounded-full ${
                phone.purchaseStatus === 'APPROVED'
                  ? 'bg-green-100 dark:bg-green-900/50'
                  : phone.purchaseStatus === 'REJECTED'
                  ? 'bg-red-100 dark:bg-red-900/50'
                  : 'bg-yellow-100 dark:bg-yellow-900/50'
              }`}
            >
              <Text
                className={`text-sm font-bold ${
                  phone.purchaseStatus === 'APPROVED'
                    ? 'text-green-700 dark:text-green-300'
                    : phone.purchaseStatus === 'REJECTED'
                    ? 'text-red-700 dark:text-red-300'
                    : 'text-yellow-700 dark:text-yellow-300'
                }`}
              >
                {phone.purchaseStatus}
              </Text>
            </View>
          </View>
        </View>

        {/* Price Highlight Card */}
        <View className="mx-6 mb-6 -mt-4">
          <InfoCard>
            <View className="flex-row justify-between items-center">
              <View className="flex-1">
                <Text className="text-sm text-gray-500 dark:text-gray-400 mb-1">Final Purchase Price</Text>
                <Text className="text-3xl font-bold text-purple-600 dark:text-purple-400">
                  {phone.finalPurchasePrice ? `₹${phone.finalPurchasePrice}` : 'N/A'}
                </Text>
              </View>
              <View className="bg-purple-100 dark:bg-purple-900/30 rounded-full p-4">
                <FontAwesome name="rupee" size={28} color="#8b5cf6" />
              </View>
            </View>
          </InfoCard>
        </View>

        {/* Pricing Pending Alert */}
        {isPricingPending && phone.purchaseStatus === 'PENDING' && (
          <View className="mx-6 mb-6">
            <View className="bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-200 dark:border-yellow-800 rounded-2xl p-4">
              <View className="flex-row items-center mb-3">
                <FontAwesome name="exclamation-triangle" size={20} color="#f59e0b" />
                <Text className="text-base font-bold text-yellow-800 dark:text-yellow-300 ml-2">Pricing Required</Text>
              </View>
              <Text className="text-sm text-yellow-700 dark:text-yellow-400 mb-4">
                This device doesn't have a pricing range set. Please add the minimum and maximum pricing to proceed.
              </Text>
              <Pressable
                onPress={() => setPricingModalVisible(true)}
                className="bg-yellow-600 rounded-xl py-3 items-center flex-row justify-center"
              >
                <FontAwesome name="rupee" size={16} color="#fff" />
                <Text className="text-base font-bold text-white ml-2">Add Pricing Now</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Quick Stats Grid */}
        <View className="mx-6 mb-6">
          <View className="flex-row justify-between">
            <View className="flex-1 mr-2">
              <InfoCard>
                <FontAwesome name="tag" size={20} color="#10b981" />
                <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">Cashify Price</Text>
                <Text className="text-lg font-bold text-gray-900 dark:text-white">
                  {phone.cashifyPrice ? `₹${phone.cashifyPrice}` : 'N/A'}
                </Text>
              </InfoCard>
            </View>
            <View className="flex-1 ml-2">
              <InfoCard>
                <FontAwesome name="barcode" size={20} color="#3b82f6" />
                <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">IMEI</Text>
                <Text className="text-sm font-bold text-gray-900 dark:text-white" numberOfLines={1}>
                  {phone.imei || 'N/A'}
                </Text>
              </InfoCard>
            </View>
          </View>
        </View>

        {isPurchasePending && !isPricingPending && (
          <View className="mx-6 mb-6">
            <View className="bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-2xl p-4">
              <View className="flex-row items-center mb-3">
                <FontAwesome name="shopping-cart" size={20} color="#3b82f6" />
                <Text className="text-base font-bold text-blue-800 dark:text-blue-300 ml-2">Purchase Pending</Text>
              </View>
              <Text className="text-sm text-blue-700 dark:text-blue-400 mb-4">
                This device is ready for purchase. Select a customer and finalize the purchase price to complete the
                transaction.
              </Text>
              <Pressable
                onPress={() => setPurchaseModalVisible(true)}
                className="bg-blue-600 rounded-xl py-3 items-center flex-row justify-center"
              >
                <FontAwesome name="check" size={16} color="#fff" />
                <Text className="text-base font-bold text-white ml-2">Finalize Purchase</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Pricing Breakdown */}
        <View className="mx-6 mb-6">
          <View className="flex-row items-center justify-between mb-4 px-2">
            <View className="flex-row items-center">
              <FontAwesome name="calculator" size={16} color="#8b5cf6" />
              <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 ml-2 tracking-wider uppercase">
                Pricing Breakdown
              </Text>
            </View>
            {/* Add/Edit Pricing Button in Header */}
            <Pressable
              onPress={() => setPricingModalVisible(true)}
              className="bg-purple-100 dark:bg-purple-900/30 rounded-lg px-3 py-1.5"
            >
              <Text className="text-xs font-bold text-purple-600 dark:text-purple-400">
                {isPricingPending ? 'Add' : 'Edit'}
              </Text>
            </Pressable>
          </View>
          <InfoCard noPadding>
            <View className="px-6 py-4">
              <InfoRow label="Base Price" value={phone.basePrice ? `₹${phone.basePrice}` : 'N/A'} />
              <InfoRow label="Cashify Price" value={phone.cashifyPrice ? `₹${phone.cashifyPrice}` : 'N/A'} />
              <InfoRow
                label="Price Range"
                value={`₹${phone.pricingMin || '0'} - ₹${phone.pricingMax || '0'}`}
                valueColor={isPricingPending ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-white'}
                isLast
              />
            </View>
          </InfoCard>
        </View>

        {/* Device Assessment - Form 1 */}
        {phone.cashifyForm1 && (
          <View className="mx-6 mb-6">
            <SectionHeader title="Device Assessment" icon="clipboard" />
            <AssessmentCard title="Device Specifications" icon="mobile" color="purple">
              <InfoRow label="Brand" value={phone.cashifyForm1.brand} />
              <InfoRow label="Series" value={phone.cashifyForm1.series} />
              {phone.cashifyForm1.variant && (
                <>
                  <InfoRow label="RAM" value={phone.cashifyForm1.variant.ram} />
                  <InfoRow label="Storage" value={phone.cashifyForm1.variant.storage} isLast />
                </>
              )}
            </AssessmentCard>
          </View>
        )}

        {/* Functionality Check - Form 2 */}
        {phone.cashifyForm2 && Object.keys(phone.cashifyForm2).length > 0 && (
          <View className="mx-6 mb-6">
            <AssessmentCard title="Functionality Check" icon="check-circle" color="blue">
              {phone.cashifyForm2.calls !== undefined && (
                <BooleanIndicator label="Calls Working" value={phone.cashifyForm2.calls} />
              )}
              {phone.cashifyForm2.touch !== undefined && (
                <BooleanIndicator label="Touch Working" value={phone.cashifyForm2.touch} />
              )}
              {phone.cashifyForm2.originalScreen !== undefined && (
                <BooleanIndicator label="Original Screen" value={phone.cashifyForm2.originalScreen} />
              )}
              {phone.cashifyForm2.batteryHealth && (
                <InfoRow label="Battery Health" value={phone.cashifyForm2.batteryHealth} isLast />
              )}
            </AssessmentCard>
          </View>
        )}

        {/* Physical Condition - Form 3 */}
        {phone.cashifyForm3 && Object.keys(phone.cashifyForm3).length > 0 && (
          <View className="mx-6 mb-6">
            <AssessmentCard title="Physical Condition" icon="eye" color="amber">
              {/* Screen Damage */}
              {phone.cashifyForm3.screenCracked && (
                <View className="mb-4 pb-4 border-b border-gray-100 dark:border-gray-700">
                  <Text className="text-xs font-bold text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wider">
                    Screen Damage
                  </Text>
                  <ConditionBadge condition={phone.cashifyForm3.screenCracked.option} />
                </View>
              )}

              {/* Display Issues */}
              {phone.cashifyForm3.linesSpots && (
                <View className="mb-4 pb-4 border-b border-gray-100 dark:border-gray-700">
                  <Text className="text-xs font-bold text-gray-500 dark:text-gray-400 mb-3 uppercase tracking-wider">
                    Display Issues
                  </Text>
                  <InfoRow label="Lines" value={phone.cashifyForm3.linesSpots.lines} />
                  <InfoRow label="Dead Pixels" value={phone.cashifyForm3.linesSpots.deadPixels} />
                  <InfoRow label="Discoloration" value={phone.cashifyForm3.linesSpots.discoloration} isLast />
                </View>
              )}

              {/* Panel Condition */}
              {phone.cashifyForm3.panelMissing && (
                <View className="mb-4 pb-4 border-b border-gray-100 dark:border-gray-700">
                  <Text className="text-xs font-bold text-gray-500 dark:text-gray-400 mb-3 uppercase tracking-wider">
                    Panel Condition
                  </Text>
                  <InfoRow label="Bent Screen" value={phone.cashifyForm3.panelMissing.bentScreen} />
                  <InfoRow label="Panel Status" value={phone.cashifyForm3.panelMissing.panelCondition} isLast />
                </View>
              )}

              {/* Body Damage */}
              {phone.cashifyForm3.scratchesDents && (
                <View>
                  <Text className="text-xs font-bold text-gray-500 dark:text-gray-400 mb-3 uppercase tracking-wider">
                    Body Damage
                  </Text>
                  <InfoRow label="Scratches" value={phone.cashifyForm3.scratchesDents.scratches} />
                  <InfoRow label="Dents" value={phone.cashifyForm3.scratchesDents.dents} isLast />
                </View>
              )}
            </AssessmentCard>
          </View>
        )}

        {/* Network & Connectivity - Form 4 */}
        {phone.cashifyForm4 && Object.keys(phone.cashifyForm4).length > 0 && (
          <View className="mx-6 mb-6">
            <AssessmentCard title="Network & Connectivity" icon="signal" color="green">
              {Object.entries(phone.cashifyForm4).map(([key, value], index, arr) =>
                typeof value === 'boolean' ? (
                  <BooleanIndicator key={key} label={key.replace(/([A-Z])/g, ' $1').trim()} value={value} />
                ) : (
                  <InfoRow
                    key={key}
                    label={key.replace(/([A-Z])/g, ' $1').trim()}
                    value={String(value)}
                    isLast={index === arr.length - 1}
                  />
                ),
              )}
            </AssessmentCard>
          </View>
        )}

        {/* Accessories */}
        {phone.accessories && (
          <View className="mx-6 mb-6">
            <SectionHeader title="Accessories" icon="cube" />
            <InfoCard noPadding>
              <View className="px-6 py-4">
                {phone.accessories.charger !== undefined && (
                  <BooleanIndicator label="Charger" value={phone.accessories.charger} />
                )}
                {phone.accessories.usb !== undefined && (
                  <BooleanIndicator label="USB Cable" value={phone.accessories.usb} />
                )}
                {phone.accessories.box !== undefined && <BooleanIndicator label="Box" value={phone.accessories.box} />}
              </View>
            </InfoCard>
          </View>
        )}

        {/* Photos Gallery */}
        {phone.photos.length > 0 && (
          <View className="mx-6 mb-6">
            <SectionHeader title={`Photos (${phone.photos.length})`} icon="image" />
            <View className="flex-row flex-wrap gap-3">
              {phone.photos.map((photo, index) => (
                <Pressable key={index} className="relative">
                  <Image
                    source={{ uri: photo }}
                    className="w-[110px] h-[110px] rounded-xl border-2 border-gray-200 dark:border-gray-700"
                  />
                  <View className="absolute top-2 right-2 bg-black/60 rounded-full px-2 py-1">
                    <Text className="text-white text-xs font-bold">{index + 1}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {/* Status & Details */}
        <View className="mx-6 mb-6">
          <SectionHeader title="Status & Details" icon="info-circle" />
          <InfoCard noPadding>
            <View className="px-6 py-4">
              <InfoRow
                label="Purchase Status"
                value={phone.purchaseStatus}
                valueColor={
                  phone.purchaseStatus === 'APPROVED'
                    ? 'text-green-600 dark:text-green-400'
                    : phone.purchaseStatus === 'REJECTED'
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-yellow-600 dark:text-yellow-400'
                }
              />
              <InfoRow label="Purchased" value={phone.isPurchased ? 'Yes' : 'No'} />
              <InfoRow label="Purchased At" value={phone.purchasedAt || 'N/A'} />

              {/* Added By (user) — link */}
              <InfoRow
                label="Added By"
                value={`${phone.addedBy.name} (ID: ${phone.addedBy.id})`}
                onPress={() => router.push(`${USER_PROFILE_ROUTE}?id=${encodeURIComponent(String(phone.addedBy.id))}`)}
                isLink
              />

              {/* Bought By (user) — link when present */}
              <InfoRow
                label="Bought By"
                value={phone.boughtBy ? `${phone.boughtBy.name} (ID: ${phone.boughtBy.id})` : 'N/A'}
                onPress={
                  phone.boughtBy
                    ? () => router.push(`${USER_PROFILE_ROUTE}?id=${encodeURIComponent(String(phone.boughtBy!.id))}`)
                    : undefined
                }
                isLink={Boolean(phone.boughtBy)}
              />

              {/* Customer — link when present */}
              <InfoRow
                label="Customer"
                value={phone.customer ? `${phone.customer.name} (ID: ${phone.customer.id})` : 'N/A'}
                onPress={
                  phone.customer
                    ? () =>
                        router.push(`${CUSTOMER_PROFILE_ROUTE}?id=${encodeURIComponent(String(phone.customer!.id))}`)
                    : undefined
                }
                isLink={Boolean(phone.customer)}
                isLast
              />
            </View>
          </InfoCard>
        </View>

        {/* Receipts & Proofs */}
        {(phone.purchaseReceipt || phone.paymentProof) && (
          <View className="mx-6 mb-6">
            <SectionHeader title="Receipts & Proofs" icon="file-text-o" />
            <InfoCard noPadding>
              <View className="px-6 py-4">
                {parseDocumentUris(phone.purchaseReceipt).length > 0 && (
                  <View className="py-3 border-b border-gray-100 dark:border-gray-700">
                    <View className="flex-row items-center mb-3">
                      <FontAwesome name="file-text" size={20} color="#8b5cf6" />
                      <Text className="text-base text-gray-900 dark:text-white ml-3">Purchase Receipt</Text>
                    </View>
                    <View className="flex-row flex-wrap gap-3">
                      {parseDocumentUris(phone.purchaseReceipt).map((uri, index) => (
                        <Pressable key={`${uri}-${index}`} onPress={() => setPreviewImageUri(uri)}>
                          <Image
                            source={{ uri }}
                            className="w-24 h-24 rounded-xl border border-gray-200 dark:border-gray-700"
                          />
                        </Pressable>
                      ))}
                    </View>
                  </View>
                )}
                {parseDocumentUris(phone.paymentProof).length > 0 && (
                  <View className="py-3">
                    <View className="flex-row items-center mb-3">
                      <FontAwesome name="credit-card" size={20} color="#10b981" />
                      <Text className="text-base text-gray-900 dark:text-white ml-3">Payment Proof</Text>
                    </View>
                    <View className="flex-row flex-wrap gap-3">
                      {parseDocumentUris(phone.paymentProof).map((uri, index) => (
                        <Pressable key={`${uri}-${index}`} onPress={() => setPreviewImageUri(uri)}>
                          <Image
                            source={{ uri }}
                            className="w-24 h-24 rounded-xl border border-gray-200 dark:border-gray-700"
                          />
                        </Pressable>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            </InfoCard>
          </View>
        )}

        {/* Action Buttons */}
        {isPurchasePending && isPricingPending && (
          <View className="flex flex-column gap-6 mx-6 mb-8">
            <Button
              title="Finalize Purchase"
              icon="check"
              variant="success"
              size="small"
              onPress={() => setPurchaseModalVisible(true)}
              accessibilityLabel="Finalize the purchase of this device"
            />
            <Pressable
              onPress={() => setPricingModalVisible(true)}
              className="bg-purple-600 dark:bg-purple-700 rounded-xl py-4 flex-row items-center justify-center shadow-lg"
            >
              <FontAwesome name="rupee" size={18} color="#fff" />
              <Text className="text-base font-bold text-white ml-2">
                {isPricingPending ? 'Add Pricing' : 'Update Pricing'}
              </Text>
            </Pressable>
          </View>
        )}
        <View className="mx-6 mb-8">
          <SectionHeader title="Actions" icon="cog" />
          <View className="gap-3">
            {/* Edit Button */}
            <Button
              title="Edit Phone Details"
              icon="edit"
              variant="primary"
              size="small"
              onPress={() => router.push(`/(tabs)/oldPhone/EditOldPhone?id=${id}`)}
              accessibilityLabel={`Edit ${phone.brand} ${phone.model}`}
            />

            {/* Add/Update Pricing Button */}
          </View>
        </View>
      </SafeAreaView>

      <AddPricingModal
        visible={pricingModalVisible}
        onClose={() => setPricingModalVisible(false)}
        phoneId={phone.id}
        phoneName={`${phone.brand} ${phone.model}`}
        onSuccess={handlePricingSuccess}
        isDark={isDark}
      />
      {/* Add Purchase Modal */}
      {phone && (
        <AddPurchaseModal
          visible={purchaseModalVisible}
          onClose={() => setPurchaseModalVisible(false)}
          phoneId={phone.id}
          phoneName={`${phone.brand} ${phone.model}`}
          pricingMin={phone.pricingMin}
          pricingMax={phone.pricingMax}
          onSuccess={() => {
            setPurchaseModalVisible(false);
            router.back();
          }}
          isDark={isDark}
        />
      )}
      <Modal visible={!!previewImageUri} transparent animationType="fade" onRequestClose={() => setPreviewImageUri(null)}>
        <Pressable
          className="flex-1 bg-black/90 items-center justify-center px-4"
          onPress={() => setPreviewImageUri(null)}
        >
          <Pressable
            className="absolute top-14 right-6 z-10 w-10 h-10 rounded-full bg-white/20 items-center justify-center"
            onPress={() => setPreviewImageUri(null)}
          >
            <FontAwesome name="times" size={20} color="#fff" />
          </Pressable>
          {previewImageUri ? (
            <Image
              source={{ uri: previewImageUri }}
              className="w-full h-[70%]"
              resizeMode="contain"
            />
          ) : null}
        </Pressable>
      </Modal>
    </ScrollView>
  );
}
