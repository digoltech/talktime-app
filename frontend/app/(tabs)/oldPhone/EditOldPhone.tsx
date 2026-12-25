import * as z from 'zod';
import { useState, useEffect } from 'react';
import * as ImagePicker from 'expo-image-picker';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { View, Text, ScrollView, Pressable, TextInput, Modal, Image } from 'react-native';

import api from '@/services/oldPhone.service';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { notifyError, notifySuccess } from '@/lib/toast';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';
import OldPhoneImageField from '@/components/oldPhone/OldPhoneImageField';
import { formatUploadProgress, uploadFilesToSupabaseStorage } from '@/lib/supabaseStorage';

export const updateOldPhoneBodySchema = z.object({
  accessories: z.record(z.any()).optional(),
  basePrice: z.number().positive('Base price must be positive').optional(),
  brand: z.string().min(1, 'Brand is required').max(50, 'Brand is too long').optional(),
  cashifyForm1: z.record(z.any()).optional(),
  cashifyForm2: z.record(z.any()).optional(),
  cashifyForm3: z.record(z.any()).optional(),
  cashifyForm4: z.record(z.any()).optional(),
  cashifyPrice: z.number().nonnegative('Cashify price must be non-negative').optional(),
  color: z.string().min(1, 'Color is required').max(50, 'Color is too long').optional(),
  comment: z.string().max(500, 'Comment is too long').optional(),
  condition: z.string().max(50, 'Condition is too long').optional(),
  customerId: z.number().int().positive('Valid customer ID is required').nullable().optional(),
  imei: z.string().max(15, 'IMEI is too long').optional(),
  model: z.string().min(1, 'Model is required').max(50, 'Model is too long').optional(),
  paymentProof: z.string().url('Invalid URL').optional(),
  photos: z.array(z.string().url('Invalid URL')).optional(),
  purchaseReceipt: z.string().url('Invalid URL').optional(),
  ram: z.string().min(1, 'RAM is required').max(20, 'RAM is too long').optional(),
  storage: z.string().min(1, 'Storage is required').max(20, 'Storage is too long').optional(),
  storeId: z.number().int().positive('Valid store ID is required').optional(),
});

export const updatePricingBodySchema = z.object({
  basePrice: z.number().positive('Base price must be positive').optional(),
  cashifyPrice: z.number().nonnegative('Cashify price must be non-negative').optional(),
  finalPurchasePrice: z.number().positive('Final purchase price must be positive').optional(),
  pricingMax: z.number().nonnegative('Pricing max must be non-negative').optional(),
  pricingMin: z.number().nonnegative('Pricing min must be non-negative').optional(),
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
  brand: string;
  model: string;
  photos: string[];
  createdAt: string;
  updatedAt: string;
  ram: string | null;
  imei: string | null;
  color: string | null;
  isPurchased: boolean;
  storage: string | null;
  accessories: any | null;
  condition: string | null;
  cashifyForm1: any | null;
  cashifyForm2: any | null;
  cashifyForm3: any | null;
  cashifyForm4: any | null;
  basePrice: number | null;
  pricingMin: string | null;
  pricingMax: string | null;
  purchasedAt: string | null;
  cashifyPrice: number | null;
  paymentProof: string | null;
  purchaseReceipt: string | null;
  finalPurchasePrice: string | null;
  store: { id: number; name: string };
  addedBy: { id: number; name: string };
  boughtBy: { id: number; name: string } | null;
  customer: { id: number; name: string } | null;
  purchaseStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
}

function SectionHeader({ icon, title }: { title: string; icon: string }) {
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
  editable = false,
  isLast = false,
  label,
  onChangeText,
  value,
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
  onClose,
  onSave,
  pricingData,
  saving,
  visible,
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
    accessories: undefined,
    brand: '',
    cashifyForm1: undefined,
    cashifyForm2: undefined,
    cashifyForm3: undefined,
    cashifyForm4: undefined,
    cashifyPrice: undefined,
    color: '',
    comment: '',
    condition: '',
    customerId: null,
    imei: '',
    model: '',
    paymentProof: '',
    photos: [],
    purchaseReceipt: '',
    ram: '',
    storage: '',
    storeId: undefined,
  });
  const [pricingData, setPricingData] = useState<PricingFormData>({
    basePrice: undefined,
    cashifyPrice: undefined,
    finalPurchasePrice: undefined,
    pricingMax: undefined,
    pricingMin: undefined,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [photoUploadProgress, setPhotoUploadProgress] = useState<number | null>(null);
  const [pricingModalVisible, setPricingModalVisible] = useState(false);
  const [previewImageUri, setPreviewImageUri] = useState<string | null>(null);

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
          accessories: phoneData.accessories || null,
          brand: phoneData.brand,
          cashifyForm1: phoneData.cashifyForm1 || undefined,
          cashifyForm2: phoneData.cashifyForm2 || undefined,
          cashifyForm3: phoneData.cashifyForm3 || undefined,
          cashifyForm4: phoneData.cashifyForm4 || undefined,
          cashifyPrice: phoneData.cashifyPrice,
          color: phoneData.color || '',
          comment: '',
          condition: phoneData.condition || '',
          customerId: phoneData.customer?.id || null,
          imei: phoneData.imei || '',
          model: phoneData.model,
          paymentProof: phoneData.paymentProof || '',
          photos: phoneData.photos || [],
          purchaseReceipt: phoneData.purchaseReceipt || '',
          ram: phoneData.ram || '',
          storage: phoneData.storage || '',
          storeId: phoneData.store.id,
        });
        setPricingData({
          basePrice: phoneData.basePrice,
          cashifyPrice: phoneData.cashifyPrice,
          finalPurchasePrice: phoneData.finalPurchasePrice ? parseFloat(phoneData.finalPurchasePrice) : undefined,
          pricingMax: phoneData.pricingMax ? parseFloat(phoneData.pricingMax) : undefined,
          pricingMin: phoneData.pricingMin ? parseFloat(phoneData.pricingMin) : undefined,
        });
        notifySuccess('Phone Loaded', 'Phone details retrieved successfully');
      } catch (error: any) {
        console.error('Phone Fetch Error:', {
          message: error.message,
          response: error.response?.data,
          status: error.response?.status,
        });
        notifyError(error, { fallbackMessage: 'Failed to load phone details.', title: 'Error' });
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
  }, [accessToken, id, router]);

  const handleInputChange = (field: keyof OldPhoneFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handlePhotoPick = async (fromCamera: boolean) => {
    try {
      setUploadingPhotos(true);
      setPhotoUploadProgress(0);
      const permission = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== 'granted') {
        notifyError(
          fromCamera
            ? 'Camera access is required to take photos.'
            : 'Media library access is required to upload images.',
          { title: 'Permission needed' },
        );
        return;
      }

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 1 })
        : await ImagePicker.launchImageLibraryAsync({
            allowsMultipleSelection: !fromCamera,
            mediaTypes: 'images',
            quality: 1,
          });

      if (!result.canceled && result.assets.length) {
        const uploadedUrls = await uploadFilesToSupabaseStorage(
          result.assets.map(asset => ({
            fileName: asset.fileName,
            fileSize: asset.fileSize,
            localUri: asset.uri,
            mimeType: asset.mimeType || 'image/jpeg',
          })),
          {
            accessToken,
            bucket: 'old-phone-media',
            fileNamePrefix: 'old-phone',
            folder: 'old-phones/photos',
            onProgress: ({ progress }) => setPhotoUploadProgress(progress),
          },
        );
        setFormData(prev => ({
          ...prev,
          photos: [...(prev.photos || []), ...uploadedUrls],
        }));
        notifySuccess(uploadedUrls.length > 1 ? `${uploadedUrls.length} photos uploaded` : 'Photo uploaded');
      }
    } catch (error) {
      notifyError(error, { title: 'Failed to upload photos' });
    } finally {
      setUploadingPhotos(false);
      setPhotoUploadProgress(null);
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
        accessories: formData.accessories,
        basePrice: toOptionalNumber(pricingData.basePrice),
        brand: formData.brand?.trim() || undefined,
        cashifyForm1: formData.cashifyForm1,
        cashifyForm2: formData.cashifyForm2,
        cashifyForm3: formData.cashifyForm3,
        cashifyForm4: formData.cashifyForm4,
        cashifyPrice: toOptionalNumber(formData.cashifyPrice),
        color: formData.color?.trim() || undefined,
        comment: formData.comment?.trim() || undefined,
        condition: formData.condition?.trim() || undefined,
        customerId: normalizedCustomerId ?? null,
        imei: formData.imei?.trim() || undefined,
        model: formData.model?.trim() || undefined,
        paymentProof: typeof formData.paymentProof === 'string' ? formData.paymentProof.trim() || undefined : undefined,
        photos: formData.photos,
        purchaseReceipt: normalizeReceiptValue(formData.purchaseReceipt),
        ram: formData.ram?.trim() || undefined,
        storage: formData.storage?.trim() || undefined,
        storeId: toOptionalNumber(formData.storeId),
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
      notifyError(error, { fallbackMessage: 'Failed to update phone details.', title: 'Error' });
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
              finalPurchasePrice:
                updatedPricing.finalPurchasePrice !== null && updatedPricing.finalPurchasePrice !== undefined
                  ? Number(updatedPricing.finalPurchasePrice)
                  : prev.finalPurchasePrice,
              pricingMax:
                updatedPricing.pricingMax !== null && updatedPricing.pricingMax !== undefined
                  ? Number(updatedPricing.pricingMax)
                  : prev.pricingMax,
              pricingMin:
                updatedPricing.pricingMin !== null && updatedPricing.pricingMin !== undefined
                  ? Number(updatedPricing.pricingMin)
                  : prev.pricingMin,
            }
          : {}),
      }));
      if (updatedPricing) {
        setPhone(prev =>
          prev
            ? {
                ...prev,
                ...updatedPricing,
                finalPurchasePrice:
                  updatedPricing.finalPurchasePrice !== null && updatedPricing.finalPurchasePrice !== undefined
                    ? String(updatedPricing.finalPurchasePrice)
                    : prev.finalPurchasePrice,
                pricingMax:
                  updatedPricing.pricingMax !== null && updatedPricing.pricingMax !== undefined
                    ? String(updatedPricing.pricingMax)
                    : prev.pricingMax,
                pricingMin:
                  updatedPricing.pricingMin !== null && updatedPricing.pricingMin !== undefined
                    ? String(updatedPricing.pricingMin)
                    : prev.pricingMin,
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
      notifyError(error, { fallbackMessage: 'Failed to update pricing.', title: 'Error' });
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
                    title={uploadingPhotos ? formatUploadProgress(photoUploadProgress) : 'Add Photo'}
                    icon="camera"
                    variant="primary"
                    size="small"
                    disabled={uploadingPhotos}
                    loading={uploadingPhotos}
                    onPress={() => void handlePhotoPick(true)}
                  />
                </View>
                <View className="flex-1">
                  <Button
                    title={uploadingPhotos ? formatUploadProgress(photoUploadProgress) : 'Upload'}
                    icon="image"
                    variant="success"
                    size="small"
                    disabled={uploadingPhotos}
                    loading={uploadingPhotos}
                    onPress={() => void handlePhotoPick(false)}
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
                fileNamePrefix="purchase-receipt"
                value={typeof formData.purchaseReceipt === 'string' ? formData.purchaseReceipt : undefined}
                onChange={uri => setFormData(prev => ({ ...prev, purchaseReceipt: uri }))}
                onClear={() => clearDocument('purchaseReceipt')}
              />
            </View>
            <View className="py-3 border-b border-gray-100 dark:border-gray-700">
              <OldPhoneImageField
                label="Payment Proof"
                fileNamePrefix="payment-proof"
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
