import { useColorScheme } from 'nativewind';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable } from 'react-native';

import type { OldPhoneFormData } from '@/types/oldPhone.types';

import { useAuth } from '@/context/AuthContext';
import { Card, Section } from '@/components/ui/Kit';
import { notifyError, notifySuccess } from '@/lib/toast';
import { formatUploadProgress, uploadFilesToSupabaseStorage, uploadFileToSupabaseStorage } from '@/lib/supabaseStorage';

/* ---------- helpers & validator (exported) ---------- */
function isValidIMEI(imei: string) {
  return /^\d{15}$/.test(imei);
}

export function validateBasicInfo(v: OldPhoneFormData): string[] {
  const errs: string[] = [];

  // IMEI / brand / model / storeId
  if (!v.imei?.trim()) errs.push('IMEI is required');
  else if (!isValidIMEI(v.imei.trim())) errs.push('IMEI must be a valid 15-digit number');

  // if (!v.brand?.trim()) errs.push('Brand is required');
  // if (!v.model?.trim()) errs.push('Model is required');

  // storeId is required and read-only (comes from auth)
  if (!v.storeId?.toString().trim()) errs.push('Store ID is required');

  return errs;
}

/* ------------------------------ component ------------------------------ */
export default function BasicInfoStep({
  setField,
  value,
}: {
  setField: (k: keyof OldPhoneFormData, v: any) => void;
  value: OldPhoneFormData;
}) {
  const { colorScheme } = useColorScheme();
  const ph = colorScheme === 'dark' ? '#9CA3AF' : '#6B7280';
  const { accessToken, storeId } = useAuth(); // could be number | string | undefined

  const [touched, setTouched] = useState<{ [k in keyof OldPhoneFormData]?: boolean }>({});
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  // Ensure storeId is present by default (read-only)
  const effectiveStoreId = value.storeId?.toString() || (storeId ? String(storeId) : '');

  useEffect(() => {
    // If the form doesn't have storeId yet but auth does, set it once.
    if (!value.storeId && storeId) {
      setField('storeId', String(storeId));
    }
    // If auth storeId changes and form is empty, set it too
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  const input =
    'h-14 px-4 rounded-xl text-base text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600';

  const trimOnBlur = (key: keyof OldPhoneFormData, _validator?: (s?: string) => boolean) => () => {
    const raw = (value[key] as string) ?? '';
    const t = raw.trim();
    setField(key, t);
    setTouched(s => ({ ...s, [key]: true }));
  };

  const localErrors = useMemo(() => {
    const e: Record<string, string | undefined> = {};

    if (touched.imei) {
      if (!value.imei?.trim()) e.imei = 'IMEI is required';
      else if (!isValidIMEI(value.imei.trim())) e.imei = 'Invalid IMEI';
    }
    // if (touched.brand && !value.brand?.trim()) e.brand = 'Brand is required';
    // if (touched.model && !value.model?.trim()) e.model = 'Model is required';

    if (!effectiveStoreId) e.storeId = 'Store ID is required';

    return e;
  }, [touched, value, effectiveStoreId]);

  const uploadPickedAssets = async (field: keyof OldPhoneFormData, fromCamera: boolean, multiple: boolean = false) => {
    try {
      setUploadingField(String(field));
      setUploadProgress(0);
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
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: 'images',
            quality: 0.85,
          })
        : await ImagePicker.launchImageLibraryAsync({
            allowsMultipleSelection: multiple,
            mediaTypes: 'images',
            quality: 0.85,
          });

      if (result.canceled || !result.assets.length) {
        return;
      }

      if (multiple) {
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
            onProgress: ({ progress }) => setUploadProgress(progress),
          },
        );
        const current = (value[field] as string[]) || [];
        setField(field, [...current, ...uploadedUrls]);
        notifySuccess(uploadedUrls.length > 1 ? `${uploadedUrls.length} images uploaded` : 'Image uploaded');
      } else {
        const asset = result.assets[0];
        const isDocumentField = field === 'paymentProof' || field === 'purchaseReceipt';
        const uploaded = await uploadFileToSupabaseStorage({
          accessToken,
          bucket: isDocumentField ? 'old-phone-documents' : 'old-phone-media',
          fileName: asset.fileName,
          fileNamePrefix: String(field),
          fileSize: asset.fileSize,
          folder: isDocumentField ? 'old-phones/documents' : 'old-phones/photos',
          localUri: asset.uri,
          mimeType: asset.mimeType || 'image/jpeg',
          onProgress: ({ progress }) => setUploadProgress(progress),
        });
        setField(field, uploaded.publicUrl);
        notifySuccess(isDocumentField ? 'Document uploaded' : 'Image uploaded');
      }
    } catch (error) {
      notifyError(error, { title: 'Failed to upload image' });
    } finally {
      setUploadingField(null);
      setUploadProgress(null);
    }
  };

  const takePhoto = (field: keyof OldPhoneFormData, multiple: boolean = false) =>
    uploadPickedAssets(field, true, multiple);

  const pickImage = (field: keyof OldPhoneFormData, multiple: boolean = false) =>
    uploadPickedAssets(field, false, multiple);

  return (
    <Card className="mx-4 mb-8">
      <Text className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">Device Information</Text>
      <Text className="text-sm text-gray-600 dark:text-gray-400 mb-4">Provide details for accurate evaluation.</Text>

      <ScrollView showsVerticalScrollIndicator={false}>
        <Section title="Device Specifications">
          {/* IMEI (required) */}
          <View className="mb-4">
            <View className="flex-row items-center mb-2">
              <Text className="text-sm font-semibold text-gray-900 dark:text-gray-100">IMEI</Text>
              <Text className="text-red-500 ml-1">*</Text>
            </View>
            <TextInput
              className={`${input} ${localErrors.imei ? 'border-red-500' : ''}`}
              placeholder="Enter 15-digit IMEI number"
              placeholderTextColor={ph}
              value={value.imei || ''}
              onChangeText={t => setField('imei', t)}
              onBlur={trimOnBlur('imei')}
              keyboardType="numeric"
            />
            {!!localErrors.imei && <Text className="text-xs text-red-600 mt-1">{localErrors.imei}</Text>}
          </View>

          {/* Brand (required) */}
          {/* <View className="mb-4">
            <View className="flex-row items-center mb-2">
              <Text className="text-sm font-semibold text-gray-900 dark:text-gray-100">Brand</Text>
              <Text className="text-red-500 ml-1">*</Text>
            </View>
            <TextInput
              className={`${input} ${localErrors.brand ? 'border-red-500' : ''}`}
              placeholder="Apple, Samsung…"
              placeholderTextColor={ph}
              value={value.brand}
              onChangeText={t => setField('brand', t)}
              onBlur={trimOnBlur('brand')}
              autoCapitalize="words"
            />
            {!!localErrors.brand && <Text className="text-xs text-red-600 mt-1">{localErrors.brand}</Text>}
          </View> */}

          {/* Model (required) */}
          {/* <View className="mb-4">
            <View className="flex-row items-center mb-2">
              <Text className="text-sm font-semibold text-gray-900 dark:text-gray-100">Model</Text>
              <Text className="text-red-500 ml-1">*</Text>
            </View>
            <TextInput
              className={`${input} ${localErrors.model ? 'border-red-500' : ''}`}
              placeholder="iPhone 14 Pro, S23 Ultra…"
              placeholderTextColor={ph}
              value={value.model}
              onChangeText={t => setField('model', t)}
              onBlur={trimOnBlur('model')}
            />
            {!!localErrors.model && <Text className="text-xs text-red-600 mt-1">{localErrors.model}</Text>}
          </View> */}
        </Section>

        <Section title="Business Details" subtitle="Store and customer identification">
          {/* Customer ID (optional free entry) */}
          <View className="flex-column gap-3 mb-4">
            <TextInput
              className={`${input} flex-1`}
              placeholder="Customer ID"
              placeholderTextColor={ph}
              value={value.customerId || ''}
              onChangeText={t => setField('customerId', t)}
              onBlur={trimOnBlur('customerId')}
              keyboardType="numeric"
            />

            {/* Store ID (read-only, auto-set) */}
            <View className="flex-1">
              <View className="flex-row items-center mb-2">
                <Text className="text-sm font-semibold text-gray-900 dark:text-gray-100">Store ID</Text>
                <Text className="text-red-500 ml-1">*</Text>
              </View>
              <TextInput
                className={`${input} ${!effectiveStoreId ? 'border-red-500' : ''}`}
                value={effectiveStoreId}
                placeholder="Not available"
                placeholderTextColor={ph}
                editable={false}
                selectTextOnFocus={false}
              />
              {!effectiveStoreId && (
                <Text className="text-xs text-red-600 mt-1">
                  Store ID is required — your account has no store assigned.
                </Text>
              )}
            </View>
          </View>
        </Section>

        <Section title="Pricing" subtitle="Base evaluation">
          <TextInput
            className={input}
            placeholder="Base Price- Phone Original Price"
            placeholderTextColor={ph}
            value={value.basePrice || ''}
            onChangeText={t => setField('basePrice', t)}
            onBlur={trimOnBlur('basePrice')}
            keyboardType="numeric"
          />
        </Section>

        <Section title="Documents" subtitle="Receipt & payment proof">
          {/* Payment Proof */}
          <View className="mb-6">
            <Text className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-2">
              Payment Proof (optional)
            </Text>
            <Pressable
              onPress={() => takePhoto('paymentProof')}
              disabled={uploadingField === 'paymentProof'}
              className="h-12 bg-blue-100 dark:bg-blue-900 rounded-xl justify-center items-center mb-2"
            >
              <Text className="text-blue-800 dark:text-blue-100 font-medium">
                {uploadingField === 'paymentProof' ? formatUploadProgress(uploadProgress) : 'Take Photo'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => pickImage('paymentProof')}
              disabled={uploadingField === 'paymentProof'}
              className="h-12 bg-green-100 dark:bg-green-900 rounded-xl justify-center items-center"
            >
              <Text className="text-green-800 dark:text-green-100 font-medium">
                {uploadingField === 'paymentProof' ? formatUploadProgress(uploadProgress) : 'Upload from Gallery'}
              </Text>
            </Pressable>
            {Boolean(value.paymentProof) && (
              <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">Image selected</Text>
            )}
          </View>
        </Section>

        <Section title="Upload Real Mobile Images" subtitle="Add multiple images of the mobile device">
          <View className="flex flex-row justify-between mb-6">
            <Pressable
              onPress={() => takePhoto('photos', true)}
              disabled={uploadingField === 'photos'}
              className="w-24 h-12 bg-blue-600 rounded-xl justify-center items-center mb-2"
            >
              <Text className="text-white font-bold">
                {uploadingField === 'photos' ? formatUploadProgress(uploadProgress) : 'Take Photo'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => pickImage('photos', true)}
              disabled={uploadingField === 'photos'}
              className="w-48 h-12 bg-green-600 rounded-xl justify-center items-center"
            >
              <Text className="text-white font-bold">
                {uploadingField === 'photos' ? formatUploadProgress(uploadProgress) : 'Upload from Gallery'}
              </Text>
            </Pressable>
            {value.photos?.length > 0 && (
              <Text className="text-xs text-gray-500 mt-2">{value.photos.length} images selected</Text>
            )}
          </View>
        </Section>
      </ScrollView>
    </Card>
  );
}
