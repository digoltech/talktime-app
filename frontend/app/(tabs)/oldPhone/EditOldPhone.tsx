import { useState, useEffect } from 'react';
import { useColorScheme } from 'nativewind';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { View, Text, ScrollView, Pressable, TextInput, Modal, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as z from 'zod';
import api from '@/services/oldPhone.service';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { notifyError, notifySuccess } from '@/lib/toast';
import { uploadFilesToSupabaseStorage } from '@/lib/supabaseStorage';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';
import OldPhoneImageField from '@/components/oldPhone/OldPhoneImageField';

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

const toOptionalNumber = (value: unknown) => {
  if (value === '' || value === null || value === undefined) {
    return undefined;
  }
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const normalizeReceiptValue = (value: unknown) => {
  if (Array.isArray(value)) {
    return value.find((item): item is string => typeof item === 'string' && item.trim().length > 0);
  }
  if (typeof value === 'string') {
    return value.trim() || undefined;
  }
  return undefined;
};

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
  const [previewImageUri, setPreviewImageUri] = useState<string | null>(null);
  const { colorScheme } = useColorScheme();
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
        notifySuccess('Phone Loaded', 'Phone details retrieved successfully');
      } catch (error: any) {
        console.error('Phone Fetch Error:', {
          message: error.message,
          response: error.response?.data,
          status: error.response?.status,
        });
        notifyError('Failed to load phone details.', { title: 'Error' });
        router.push('/(tabs)/oldPhone');
      } finally {
        setLoading(false);
      }
    };

    if (accessToken && id) {
      fetchPhone();
    } else {
      notifyError('Please log in to edit phone details.', { title: 'Authentication Error' });
      router.push('/auth/login');
    }
  }, [accessToken, id]);

  const handleInputChange = (field: keyof OldPhoneFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handlePhotoPick = async (fromCamera: boolean) => {
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsMultipleSelection: !fromCamera,
          quality: 1,
        });

    if (!result.canceled) {
      const uploadedUrls = await uploadFilesToSupabaseStorage(
        result.assets.map(asset => ({
          localUri: asset.uri,
          mimeType: asset.mimeType || 'image/jpeg',
        })),
        {
          bucket: 'old-phone-media',
          fileNamePrefix: 'old-phone',
          folder: 'old-phones/photos',
        },
      );
      setFormData(prev => ({
        ...prev,
        photos: [...(prev.photos || []), ...uploadedUrls],
      }));
    }
  };

  const handleRemovePhoto = (photoIndex: number) => {
    setFormData(prev => ({
      ...prev,
      photos: (prev.photos || []).filter((_, index) => index !== photoIndex),
    }));
  };

  const clearDocument = (field: 'purchaseReceipt' | 'paymentProof') => {
    setFormData(prev => ({ ...prev, [field]: '' }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const normalizedCustomerId = toOptionalNumber(formData.customerId);
      const normalizedFormData = {
        imei: formData.imei?.trim() || undefined,
        brand: formData.brand?.trim() || undefined,
        model: formData.model?.trim() || undefined,
        color: formData.color?.trim() || undefined,
        storage: formData.storage?.trim() || undefined,
        ram: formData.ram?.trim() || undefined,
        condition: formData.condition?.trim() || undefined,
        photos: formData.photos,
        cashifyForm1: formData.cashifyForm1,
        cashifyForm2: formData.cashifyForm2,
        cashifyForm3: formData.cashifyForm3,
        cashifyForm4: formData.cashifyForm4,
        cashifyPrice: toOptionalNumber(formData.cashifyPrice),
        customerId: normalizedCustomerId ?? null,
        accessories: formData.accessories,
        basePrice: toOptionalNumber(pricingData.basePrice),
        storeId: toOptionalNumber(formData.storeId),
        purchaseReceipt: normalizeReceiptValue(formData.purchaseReceipt),
        paymentProof: typeof formData.paymentProof === 'string' ? formData.paymentProof.trim() || undefined : undefined,
        comment: formData.comment?.trim() || undefined,
      };

      const validationResult = updateOldPhoneBodySchema.safeParse(normalizedFormData);
      if (!validationResult.success) {
        notifyError(validationResult.error.errors[0].message, { title: 'Validation Error' });
        return;
      }

      const response = await api.patch(`/oldPhones/${id}`, validationResult.data, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (response.data?.oldPhone) {
        setPhone(prev =>
          prev
            ? {
                ...prev,
                ...validationResult.data,
                ...response.data.oldPhone,
              }
            : prev,
        );
      }
      notifySuccess('Success', 'Phone details updated successfully');
      router.push('/(tabs)/oldPhone');
    } catch (error: any) {
      console.error('Update Error:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
      });
      notifyError('Failed to update phone details.', { title: 'Error' });
    } finally {
      setSaving(false);
    }
  };

  const handlePricingSave = async (pricingFormData: PricingFormData) => {
    try {
      setSaving(true);
      const validationResult = updatePricingBodySchema.safeParse(pricingFormData);
      if (!validationResult.success) {
        notifyError(validationResult.error.errors[0].message, { title: 'Validation Error' });
        return;
      }

      // Ensure all fields are sent as numbers, filtering out undefined values
      const cleanedData = Object.fromEntries(
        Object.entries(pricingFormData).filter(([_, value]) => value !== undefined),
      );

      const response = await api.patch(`/oldPhones/update-pricing/${id}`, cleanedData, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const updatedPricing = response.data?.oldPhone;

      setPricingData(prev => ({
        ...prev,
        ...(updatedPricing
          ? {
              basePrice: updatedPricing.basePrice ?? prev.basePrice,
              cashifyPrice: updatedPricing.cashifyPrice ?? prev.cashifyPrice,
              pricingMin:
                updatedPricing.pricingMin !== null && updatedPricing.pricingMin !== undefined
                  ? Number(updatedPricing.pricingMin)
                  : prev.pricingMin,
              pricingMax:
                updatedPricing.pricingMax !== null && updatedPricing.pricingMax !== undefined
                  ? Number(updatedPricing.pricingMax)
                  : prev.pricingMax,
              finalPurchasePrice:
                updatedPricing.finalPurchasePrice !== null && updatedPricing.finalPurchasePrice !== undefined
                  ? Number(updatedPricing.finalPurchasePrice)
                  : prev.finalPurchasePrice,
            }
          : {}),
      }));
      if (updatedPricing) {
        setPhone(prev =>
          prev
            ? {
                ...prev,
                ...updatedPricing,
                pricingMin:
                  updatedPricing.pricingMin !== null && updatedPricing.pricingMin !== undefined
                    ? String(updatedPricing.pricingMin)
                    : prev.pricingMin,
                pricingMax:
                  updatedPricing.pricingMax !== null && updatedPricing.pricingMax !== undefined
                    ? String(updatedPricing.pricingMax)
                    : prev.pricingMax,
                finalPurchasePrice:
                  updatedPricing.finalPurchasePrice !== null && updatedPricing.finalPurchasePrice !== undefined
                    ? String(updatedPricing.finalPurchasePrice)
                    : prev.finalPurchasePrice,
              }
            : prev,
        );
      }
      setPricingModalVisible(false);
      notifySuccess('Success', 'Pricing updated successfully');
    } catch (error: any) {
      console.error('Pricing Update Error:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
      });
      notifyError('Failed to update pricing.', { title: 'Error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <DetailSkeleton />;

  if (!phone) {
    return null;
  }

  return (
    <ScrollView className="flex-1 bg-gray-100 dark:bg-gray-900" contentContainerStyle={{ paddingBottom: 20 }}>
      <SafeAreaView className="flex-1">
        <View className="relative bg-gradient-to-b from-purple-100 to-transparent dark:from-purple-900/30 px-6 pt-4 pb-4">
          <View className="items-center">
            <Text className="text-2xl font-bold text-gray-900 dark:text-white mt-0 text-center">
              {phone.brand} {phone.model}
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
            <View className="py-3 border-b border-gray-100 dark:border-gray-700">
              <Text className="text-sm text-gray-500 dark:text-gray-400 mb-3">Photos</Text>
              <View className="flex-row gap-2 mb-3">
                <View className="flex-1">
                  <Button
                    title="Add Photo"
                    icon="camera"
                    variant="primary"
                    size="small"
                    onPress={() => handlePhotoPick(true)}
                  />
                </View>
                <View className="flex-1">
                  <Button
                    title="Upload"
                    icon="image"
                    variant="success"
                    size="small"
                    onPress={() => handlePhotoPick(false)}
                  />
                </View>
              </View>
              {formData.photos && formData.photos.length > 0 ? (
                <View className="flex-row flex-wrap gap-3">
                  {formData.photos.map((photo, index) => (
                    <View key={`${photo}-${index}`} className="relative">
                      <Pressable onPress={() => setPreviewImageUri(photo)}>
                        <Image
                          source={{ uri: photo }}
                          className="w-20 h-20 rounded-xl border border-gray-200 dark:border-gray-700"
                        />
                      </Pressable>
                      <Pressable
                        onPress={() => handleRemovePhoto(index)}
                        className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 items-center justify-center"
                      >
                        <FontAwesome name="times" size={12} color="#fff" />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : (
                <Text className="text-xs text-gray-500 dark:text-gray-400">No photos selected</Text>
              )}
            </View>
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
            <View className="py-3 border-b border-gray-100 dark:border-gray-700">
              <OldPhoneImageField
                label="Purchase Receipt"
                value={typeof formData.purchaseReceipt === 'string' ? formData.purchaseReceipt : undefined}
                onChange={uri => setFormData(prev => ({ ...prev, purchaseReceipt: uri }))}
                onClear={() => clearDocument('purchaseReceipt')}
              />
            </View>
            <View className="py-3 border-b border-gray-100 dark:border-gray-700">
              <OldPhoneImageField
                label="Payment Proof"
                value={typeof formData.paymentProof === 'string' ? formData.paymentProof : undefined}
                onChange={uri => setFormData(prev => ({ ...prev, paymentProof: uri }))}
                onClear={() => clearDocument('paymentProof')}
              />
            </View>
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
        <Modal
          visible={!!previewImageUri}
          transparent
          animationType="fade"
          onRequestClose={() => setPreviewImageUri(null)}
        >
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
              <Image source={{ uri: previewImageUri }} className="w-full h-[70%]" resizeMode="contain" />
            ) : null}
          </Pressable>
        </Modal>
      </SafeAreaView>
    </ScrollView>
  );
}
