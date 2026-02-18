import { useState, useEffect } from 'react';
import { useColorScheme } from 'nativewind';
import Toast from 'react-native-toast-message';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { View, Text, ActivityIndicator, ScrollView, Pressable, TextInput, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as z from 'zod';
import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';

export const updateOldPhoneBodySchema = z.object({
  imei: z.string().max(15, 'IMEI is too long').optional(),
  brand: z.string().min(1, 'Brand is required').max(50, 'Brand is too long').optional(),
  model: z.string().min(1, 'Model is required').max(50, 'Model is too long').optional(),
  color: z.string().min(1, 'Color is required').max(50, 'Color is too long').optional(),
  storage: z.string().min(1, 'Storage is required').max(20, 'Storage is too long').optional(),
  ram: z.string().min(1, 'RAM is required').max(20, 'RAM is too long').optional(),
  condition: z.string().max(50, 'Condition is too long').optional(),
  photos: z.array(z.string().url('Invalid URL')).optional(),
  cashifyForm1: z.record(z.any()).optional(),
  cashifyForm2: z.record(z.any()).optional(),
  cashifyForm3: z.record(z.any()).optional(),
  cashifyForm4: z.record(z.any()).optional(),
  cashifyPrice: z.number().nonnegative('Cashify price must be non-negative').optional(),
  customerId: z.number().int().positive('Valid customer ID is required').nullable().optional(),
  accessories: z.record(z.any()).optional(),
  basePrice: z.number().positive('Base price must be positive').optional(),
  purchaseReceipt: z.string().url('Invalid URL').optional(),
  paymentProof: z.string().url('Invalid URL').optional(),
  storeId: z.number().int().positive('Valid store ID is required').optional(),
  comment: z.string().max(500, 'Comment is too long').optional(),
});

export const updatePricingBodySchema = z.object({
  pricingMin: z.number().nonnegative('Pricing min must be non-negative').optional(),
  pricingMax: z.number().nonnegative('Pricing max must be non-negative').optional(),
  finalPurchasePrice: z.number().positive('Final purchase price must be positive').optional(),
  basePrice: z.number().positive('Base price must be positive').optional(),
  cashifyPrice: z.number().nonnegative('Cashify price must be non-negative').optional(),
});

type OldPhoneFormData = z.infer<typeof updateOldPhoneBodySchema>;
type PricingFormData = z.infer<typeof updatePricingBodySchema>;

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
  editable = false,
  onChangeText,
  isLast = false,
}: {
  label: string;
  value: string | number | null;
  editable?: boolean;
  onChangeText?: (text: string) => void;
  isLast?: boolean;
}) {
  return (
    <View className={`flex-row items-center py-3 ${!isLast && 'border-b border-gray-100 dark:border-gray-700'}`}>
      <Text className="text-sm text-gray-500 dark:text-gray-400 flex-1">{label}</Text>
      {editable ? (
        <TextInput
          className="text-base font-semibold text-gray-900 dark:text-white text-right flex-1"
          value={value ? String(value) : ''}
          onChangeText={onChangeText}
          placeholder="Enter value"
          placeholderTextColor="#9ca3af"
          keyboardType="numeric"
        />
      ) : (
        <Text className="text-base font-semibold text-gray-900 dark:text-white text-right flex-1">
          {value || 'N/A'}
        </Text>
      )}
    </View>
  );
}

function PricingModal({
  visible,
  onClose,
  pricingData,
  onSave,
  saving,
}: {
  visible: boolean;
  onClose: () => void;
  pricingData: PricingFormData;
  onSave: (data: PricingFormData) => void;
  saving: boolean;
}) {
  const [formData, setFormData] = useState(pricingData);

  const handleInputChange = (field: keyof PricingFormData, value: string) => {
    const numValue = value ? parseFloat(value) : undefined;
    setFormData(prev => ({ ...prev, [field]: numValue }));
  };

  const handleSave = () => {
    onSave(formData);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <SafeAreaView className="flex-1 bg-white dark:bg-gray-900">
        <View className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex-row items-center justify-between">
          <Text className="text-lg font-semibold text-gray-900 dark:text-gray-100">Edit Pricing</Text>
          <Pressable onPress={onClose} className="px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-800">
            <Text className="text-gray-700 dark:text-gray-300">Close</Text>
          </Pressable>
        </View>
        <ScrollView className="px-5 pt-4" contentContainerStyle={{ paddingBottom: 20 }}>
          <InfoCard>
            <InfoRow
              label="Base Price"
              value={formData.basePrice?.toString() || ''}
              editable
              onChangeText={text => handleInputChange('basePrice', text)}
            />
            <InfoRow
              label="Cashify Price"
              value={formData.cashifyPrice?.toString() || ''}
              editable
              onChangeText={text => handleInputChange('cashifyPrice', text)}
            />
            <InfoRow
              label="Pricing Min"
              value={formData.pricingMin?.toString() || ''}
              editable
              onChangeText={text => handleInputChange('pricingMin', text)}
            />
            <InfoRow
              label="Pricing Max"
              value={formData.pricingMax?.toString() || ''}
              editable
              onChangeText={text => handleInputChange('pricingMax', text)}
            />
            <InfoRow
              label="Final Purchase Price"
              value={formData.finalPurchasePrice?.toString() || ''}
              editable
              onChangeText={text => handleInputChange('finalPurchasePrice', text)}
              isLast
            />
          </InfoCard>
          <View className="mt-6">
            <Button
              title={saving ? 'Saving...' : 'Save Pricing'}
              icon={saving ? 'spinner' : 'save'}
              variant="primary"
              size="small"
              onPress={handleSave}
              disabled={saving}
              accessibilityLabel="Save pricing changes"
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export default function EditOldPhoneProfile() {
  const [phone, setPhone] = useState<OldPhone | null>(null);
  const [formData, setFormData] = useState<OldPhoneFormData>({
    imei: '',
    brand: '',
    model: '',
    color: '',
    storage: '',
    ram: '',
    condition: '',
    photos: [],
    cashifyForm1: undefined,
    cashifyForm2: undefined,
    cashifyForm3: undefined,
    cashifyForm4: undefined,
    cashifyPrice: undefined,
    customerId: null,
    accessories: undefined,
    purchaseReceipt: '',
    paymentProof: '',
    storeId: undefined,
    comment: '',
  });
  const [pricingData, setPricingData] = useState<PricingFormData>({
    basePrice: undefined,
    cashifyPrice: undefined,
    pricingMin: undefined,
    pricingMax: undefined,
    finalPurchasePrice: undefined,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pricingModalVisible, setPricingModalVisible] = useState(false);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken } = useAuth();

  useEffect(() => {
    const fetchPhone = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/oldPhones/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const phoneData = response.data.oldPhone;
        setPhone(phoneData);
        setFormData({
          imei: phoneData.imei || '',
          brand: phoneData.brand,
          model: phoneData.model,
          color: phoneData.color || '',
          storage: phoneData.storage || '',
          ram: phoneData.ram || '',
          condition: phoneData.condition || '',
          photos: phoneData.photos || [],
          cashifyForm1: phoneData.cashifyForm1 || undefined,
          cashifyForm2: phoneData.cashifyForm2 || undefined,
          cashifyForm3: phoneData.cashifyForm3 || undefined,
          cashifyForm4: phoneData.cashifyForm4 || undefined,
          cashifyPrice: phoneData.cashifyPrice,
          customerId: phoneData.customer?.id || null,
          accessories: phoneData.accessories || null,
          purchaseReceipt: phoneData.purchaseReceipt || '',
          paymentProof: phoneData.paymentProof || '',
          storeId: phoneData.store.id,
          comment: '',
        });
        setPricingData({
          basePrice: phoneData.basePrice,
          cashifyPrice: phoneData.cashifyPrice,
          pricingMin: phoneData.pricingMin ? parseFloat(phoneData.pricingMin) : undefined,
          pricingMax: phoneData.pricingMax ? parseFloat(phoneData.pricingMax) : undefined,
          finalPurchasePrice: phoneData.finalPurchasePrice ? parseFloat(phoneData.finalPurchasePrice) : undefined,
        });
        Toast.show({
          position: 'bottom',
          text1: 'Phone Loaded',
          text2: 'Phone details retrieved successfully',
          type: 'success',
        });
      } catch (error: any) {
        console.error('Phone Fetch Error:', {
          message: error.message,
          response: error.response?.data,
          status: error.response?.status,
        });
        Toast.show({
          position: 'bottom',
          text1: 'Error',
          text2: error.response?.data?.message || 'Failed to load phone details.',
          type: 'error',
        });
        router.push('/(tabs)/oldPhone');
      } finally {
        setLoading(false);
      }
    };

    if (accessToken && id) {
      fetchPhone();
    } else {
      Toast.show({
        position: 'bottom',
        text1: 'Authentication Error',
        text2: 'Please log in to edit phone details.',
        type: 'error',
        visibilityTime: 3000,
      });
      router.push('/auth/login');
    }
  }, [accessToken, id]);

  const handleInputChange = (field: keyof OldPhoneFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    try {
      console.log('Submitting form data:', formData); // Debug log
      setSaving(true);
      const validationResult = updateOldPhoneBodySchema.safeParse(formData);
      if (!validationResult.success) {
        Toast.show({
          position: 'bottom',
          text1: 'Validation Error',
          text2: validationResult.error.errors[0].message,
          type: 'error',
        });
        return;
      }

      await api.patch(`/oldPhones/${id}`, formData, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      Toast.show({
        position: 'bottom',
        text1: 'Success',
        text2: 'Phone details updated successfully',
        type: 'success',
      });
      router.push('/(tabs)/oldPhone');
    } catch (error: any) {
      console.error('Update Error:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
      });
      Toast.show({
        position: 'bottom',
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to update phone details.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePricingSave = async (pricingFormData: PricingFormData) => {
    try {
      setSaving(true);
      const validationResult = updatePricingBodySchema.safeParse(pricingFormData);
      if (!validationResult.success) {
        Toast.show({
          position: 'bottom',
          text1: 'Validation Error',
          text2: validationResult.error.errors[0].message,
          type: 'error',
        });
        return;
      }

      // Ensure all fields are sent as numbers, filtering out undefined values
      const cleanedData = Object.fromEntries(
        Object.entries(pricingFormData).filter(([_, value]) => value !== undefined),
      );

      const response = await api.patch(`/oldPhones/update-pricing/${id}`, cleanedData, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      setPricingData(prev => ({
        ...prev,
        ...response.data,
      }));
      setPricingModalVisible(false);
      Toast.show({
        position: 'bottom',
        text1: 'Success',
        text2: 'Pricing updated successfully',
        type: 'success',
      });
    } catch (error: any) {
      console.error('Pricing Update Error:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
      });
      Toast.show({
        position: 'bottom',
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to update pricing.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-gray-100 dark:bg-gray-900 justify-center items-center">
        <ActivityIndicator size="large" color="#8b5cf6" />
        <Text className="text-gray-600 dark:text-gray-400 mt-4">Loading phone details...</Text>
      </SafeAreaView>
    );
  }

  if (!phone) {
    return null;
  }

  return (
    <ScrollView className="flex-1 bg-gray-100 dark:bg-gray-900" contentContainerStyle={{ paddingBottom: 20 }}>
      <SafeAreaView className="flex-1">
        <View className="relative bg-gradient-to-b from-purple-100 to-transparent dark:from-purple-900/30 px-6 pt-6 pb-8">
          <Pressable
            className="mb-6 p-2 bg-white dark:bg-gray-800 rounded-full w-10 h-10 items-center justify-center shadow-md"
            onPress={() => router.back()}
            accessibilityLabel="Go back to phone profile"
          >
            <FontAwesome name="arrow-left" size={18} color={isDark ? '#D1D5DB' : '#4B5563'} />
          </Pressable>
          <View className="items-center">
            <Text className="text-3xl font-bold text-gray-900 dark:text-white mt-6 text-center">
              Edit {phone.brand} {phone.model}
            </Text>
          </View>
        </View>

        <View className="mx-6 mb-6">
          <SectionHeader title="Basic Information" icon="info-circle" />
          <InfoCard>
            <InfoRow
              label="IMEI"
              value={formData.imei || ''}
              editable
              onChangeText={text => handleInputChange('imei', text)}
            />
            <InfoRow
              label="Brand"
              value={formData.brand || ''}
              editable
              onChangeText={text => handleInputChange('brand', text)}
            />
            <InfoRow
              label="Model"
              value={formData.model || ''}
              editable
              onChangeText={text => handleInputChange('model', text)}
            />
            <InfoRow
              label="Color"
              value={formData.color || ''}
              editable
              onChangeText={text => handleInputChange('color', text)}
            />
            <InfoRow
              label="Storage"
              value={formData.storage || ''}
              editable
              onChangeText={text => handleInputChange('storage', text)}
            />
            <InfoRow
              label="RAM"
              value={formData.ram || ''}
              editable
              onChangeText={text => handleInputChange('ram', text)}
            />
            <InfoRow
              label="Condition"
              value={formData.condition || ''}
              editable
              onChangeText={text => handleInputChange('condition', text)}
            />
            <InfoRow label="Photos" value={formData.photos?.join(', ') || 'N/A'} editable={false} />
            <InfoRow
              label="Cashify Price"
              value={pricingData.cashifyPrice ? `₹${pricingData.cashifyPrice}` : 'N/A'}
              editable={false}
            />
            <InfoRow
              label="Base Price"
              value={pricingData.basePrice ? `₹${pricingData.basePrice}` : 'N/A'}
              editable={false}
            />
            <InfoRow
              label="Price Range"
              value={
                pricingData.pricingMin && pricingData.pricingMax
                  ? `₹${pricingData.pricingMin} - ₹${pricingData.pricingMax}`
                  : 'N/A'
              }
              editable={false}
            />
            <InfoRow
              label="Final Purchase Price"
              value={pricingData.finalPurchasePrice ? `₹${pricingData.finalPurchasePrice}` : 'N/A'}
              editable={false}
            />
          </InfoCard>
          <View className="mt-4">
            <Button
              title="Change Prices"
              icon="edit"
              variant="primary"
              size="small"
              onPress={() => setPricingModalVisible(true)}
              accessibilityLabel="Change pricing details"
            />
          </View>
        </View>

        <View className="mx-6 mb-6">
          <SectionHeader title="Additional Details" icon="cog" />
          <InfoCard>
            <InfoRow
              label="Customer ID"
              value={formData.customerId?.toString() || ''}
              editable
              onChangeText={text => handleInputChange('customerId', text)}
            />
            <InfoRow
              label="Store ID"
              value={formData.storeId?.toString() || ''}
              editable
              onChangeText={text => handleInputChange('storeId', text)}
            />
            <InfoRow
              label="Purchase Receipt"
              value={formData.purchaseReceipt || ''}
              editable
              onChangeText={text => handleInputChange('purchaseReceipt', text)}
            />
            <InfoRow
              label="Payment Proof"
              value={formData.paymentProof || ''}
              editable
              onChangeText={text => handleInputChange('paymentProof', text)}
            />
            <InfoRow
              label="Comment"
              value={formData.comment || ''}
              editable
              onChangeText={text => handleInputChange('comment', text)}
              isLast
            />
          </InfoCard>
        </View>

        <View className="mx-6 mb-8">
          <Button
            title={saving ? 'Saving...' : 'Save Changes'}
            icon={saving ? 'spinner' : 'save'}
            variant="success"
            size="small"
            onPress={handleSave}
            disabled={saving}
            accessibilityLabel="Save changes to phone details"
            style={{ marginTop: 10 }}
          />
        </View>

        <PricingModal
          visible={pricingModalVisible}
          onClose={() => setPricingModalVisible(false)}
          pricingData={pricingData}
          onSave={handlePricingSave}
          saving={saving}
        />
      </SafeAreaView>
    </ScrollView>
  );
}
