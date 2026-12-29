import { useState, useEffect } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';

import type { Variant } from '@/types/newPhone.types';
import type { NewPhoneFormData as FormData } from '@/types/newPhone.types';

import api from '@/services/newPhone.service';
import { useAuth } from '@/context/AuthContext';
import { ink, muted } from '@/components/stock/kit';
import { PhotoBox } from '@/components/stock/PhotoBox';
import { notifyError, notifySuccess } from '@/lib/toast';
import { uploadFilesToSupabaseStorage } from '@/lib/supabaseStorage';

interface NewPhone {
  id: number;
  brand: string;
  model: string;
  baseRam: string;
  storeId: number;
  baseColor: string;
  basePrice: number;
  totalStock: number;
  baseStorage: string;
  availability: boolean;
  baseVariantStock: number;
  basePhoto: string | null;
  phoneLink: string | null;
  discountId: number | null;
  baseVariantId: number | null;
  variants: {
    id: number;
    ram: string;
    storage: string;
    color: string;
    price: number;
    stock: number;
    stockThreshold: number | null;
    isBase: boolean;
    isActive: boolean;
    discountId: number | null;
  }[];
  spec: {
    ram: string[];
    storage: string[];
    colors: string[];
    photos: string[];
    resolution: string | null;
    screenType: string | null;
    screenSize: string | null;
    refreshRate: string | null;
    os: string | null;
    osVersion: string | null;
    battery: string | null;
    processor: string | null;
    frontCamera: string | null;
    rearCamera: string | null;
    gamingPhone: boolean;
    companyWarrantyPeriod: number | null;
    shopWarrantyPeriod: number | null;
  } | null;
}

export default function EditNewPhone() {
  const [phone, setPhone] = useState<NewPhone | null>(null);
  const [formData, setFormData] = useState<FormData>({
    availability: true,
    baseColor: '',
    basePhoto: '',
    basePrice: '',
    baseRam: '',
    baseStorage: '',
    baseVariantId: '',
    baseVariantStock: '',
    brand: '',
    discount: {
      companyDiscount: '',
      discountCardType: '',
      discountDuration: '',
      discountType: '',
      shopDiscount: '',
    },
    discountId: '',
    model: '',
    phoneLink: '',
    spec: {
      battery: '',
      colors: [],
      companyWarrantyPeriod: 0,
      frontCamera: '',
      gamingPhone: false,
      os: '',
      osVersion: '',
      photos: [],
      processor: '',
      ram: [],
      rearCamera: '',
      refreshRate: null,
      resolution: '',
      screenSize: '',
      screenType: '',
      shopWarrantyPeriod: 0,
      storage: [],
    },
    storeId: '',
    variants: [],
  });
  const [loading, setLoading] = useState(true);
  const [, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);

  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken } = useAuth();

  const sanitizeNumericInput = (value: string) => value.replace(/[^0-9]/g, '');
  const numericRootFields = new Set<keyof FormData>([
    'basePrice',
    'baseVariantId',
    'baseVariantStock',
    'discountId',
    'storeId',
  ]);

  useEffect(() => {
    const fetchPhone = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/newPhones/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const phoneData = response.data.newPhone;
        const baseVariant = phoneData.variants.find((variant: any) => variant.isBase);
        setPhone(phoneData);
        setFormData({
          availability: phoneData.availability,
          baseColor: phoneData.baseColor || '',
          basePhoto: phoneData.basePhoto || '',
          basePrice: phoneData.basePrice?.toString() || '',
          baseRam: phoneData.baseRam || '',
          baseStorage: phoneData.baseStorage || '',
          baseVariantId: phoneData.baseVariantId?.toString() || baseVariant?.id?.toString() || '',
          baseVariantStock: baseVariant?.stock?.toString() || '',
          brand: phoneData.brand || '',
          discount: {
            companyDiscount: phoneData.discount?.companyDiscount?.toString() || '',
            discountCardType: phoneData.discount?.discountCardType || '',
            discountDuration: phoneData.discount?.discountDuration || '',
            discountType: phoneData.discount?.discountType || '',
            shopDiscount: phoneData.discount?.shopDiscount?.toString() || '',
          },
          discountId: phoneData.discountId?.toString() || '',
          model: phoneData.model || '',
          phoneLink: phoneData.phoneLink || '',
          spec: {
            battery: phoneData.spec?.battery || '',
            colors: phoneData.spec?.colors || [],
            companyWarrantyPeriod: phoneData.spec?.companyWarrantyPeriod ?? null,
            frontCamera: phoneData.spec?.frontCamera || '',
            gamingPhone: phoneData.spec?.gamingPhone || false,
            os: phoneData.spec?.os || '',
            osVersion: phoneData.spec?.osVersion || '',
            photos: phoneData.spec?.photos || [],
            processor: phoneData.spec?.processor || '',
            ram: phoneData.spec?.ram || [],
            rearCamera: phoneData.spec?.rearCamera || '',
            refreshRate: phoneData.spec?.refreshRate ?? null,
            resolution: phoneData.spec?.resolution || '',
            screenSize: phoneData.spec?.screenSize || '',
            screenType: phoneData.spec?.screenType || '',
            shopWarrantyPeriod: phoneData.spec?.shopWarrantyPeriod ?? null,
            storage: phoneData.spec?.storage || [],
          },
          storeId: phoneData.store?.id?.toString() || '',
          variants: phoneData.variants.map((variant: any) => ({
            color: variant.color || '',
            discountId: variant.discountId?.toString() || '',
            id: variant.id,
            isActive: variant.isActive,
            isBase: variant.isBase,
            price: variant.price?.toString() || '',
            ram: variant.ram || '',
            stock: variant.stock?.toString() || '',
            stockThreshold: variant.stockThreshold?.toString() || '',
            storage: variant.storage || '',
          })),
        });
        notifySuccess('Phone Loaded', 'Phone details retrieved successfully');
      } catch (error: any) {
        console.error('Phone Fetch Error:', {
          message: error.message,
          response: error.response?.data,
          status: error.response?.status,
        });
        notifyError(error, { fallbackMessage: 'Failed to load phone details.', title: 'Error' });
        if (error.response?.status === 401) {
          router.push('/auth/login');
        } else {
          router.push('/(tabs)/newPhone');
        }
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

  const handleInputChange = (key: keyof FormData, value: string | boolean | string[] | { [key: string]: string }) => {
    const nextValue = typeof value === 'string' && numericRootFields.has(key) ? sanitizeNumericInput(value) : value;
    setFormData(prev => ({ ...prev, [key]: nextValue }));
    setErrors(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSpecChange = (key: keyof FormData['spec'], value: string | number | boolean | string[]) => {
    setFormData(prev => ({
      ...prev,
      spec: { ...prev.spec, [key]: value },
    }));
    setErrors(prev => {
      const next = { ...prev };
      delete next.spec;
      return next;
    });
  };

  const validateForm = () => {
    const newErrors: Partial<Record<keyof FormData, string>> = {};
    if (!formData.brand) newErrors.brand = 'Brand is required';
    if (!formData.model) newErrors.model = 'Model is required';
    if (!formData.baseRam) newErrors.baseRam = 'Base RAM is required';
    if (!formData.baseStorage) newErrors.baseStorage = 'Base Storage is required';
    if (!formData.baseColor) newErrors.baseColor = 'Base Color is required';
    if (!formData.basePrice) newErrors.basePrice = 'Base Price is required';
    if (!formData.storeId) newErrors.storeId = 'Store ID is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      notifyError('Please fill in all required fields correctly.', { title: 'Validation Error' });
      return;
    }

    try {
      setLoading(true);
      const resolvedBaseVariantId = formData.baseVariantId ? Number(formData.baseVariantId) : null;
      const variants = formData.variants.map(variant => ({
        color: variant.color,
        discountId: variant.discountId ? Number(variant.discountId) : null,
        id: variant.id,
        isActive: variant.isActive,
        isBase: resolvedBaseVariantId ? variant.id === resolvedBaseVariantId : variant.isBase,
        price: Number(variant.price),
        ram: variant.ram,
        stock: Number(variant.stock),
        stockThreshold: Number(variant.stockThreshold),
        storage: variant.storage,
      }));

      const baseVariantIndex = variants.findIndex(variant =>
        resolvedBaseVariantId ? variant.id === resolvedBaseVariantId : variant.isBase,
      );

      if (baseVariantIndex >= 0) {
        variants[baseVariantIndex] = {
          ...variants[baseVariantIndex],
          color: formData.baseColor,
          isBase: true,
          price: Number(formData.basePrice),
          ram: formData.baseRam,
          stock: Number(formData.baseVariantStock),
          stockThreshold: Number(variants[baseVariantIndex].stockThreshold || 0),
          storage: formData.baseStorage,
        };
      } else {
        variants.unshift({
          color: formData.baseColor,
          discountId: null,
          id: resolvedBaseVariantId || undefined,
          isActive: true,
          isBase: true,
          price: Number(formData.basePrice),
          ram: formData.baseRam,
          stock: Number(formData.baseVariantStock),
          stockThreshold: 0,
          storage: formData.baseStorage,
        });
      }

      // The server requires every variant's value to be in the matching spec list
      const listed = (saved: string[], key: 'color' | 'ram' | 'storage') => [
        ...new Set([...saved, ...variants.filter(v => v.isActive).map(v => v[key] ?? '')].filter(Boolean)),
      ];

      const payload = {
        availability: formData.availability,
        baseColor: formData.baseColor,
        basePhoto: formData.basePhoto || '',
        basePrice: Number(formData.basePrice),
        baseRam: formData.baseRam,
        baseStorage: formData.baseStorage,
        baseVariantId: resolvedBaseVariantId,
        brand: formData.brand,
        discountId: formData.discountId ? Number(formData.discountId) : null,
        model: formData.model,
        phoneLink: formData.phoneLink || '',
        spec: {
          battery: formData.spec.battery || '',
          colors: listed(formData.spec.colors, 'color'),
          companyWarrantyPeriod: formData.spec.companyWarrantyPeriod ?? undefined,
          frontCamera: formData.spec.frontCamera || '',
          gamingPhone: formData.spec.gamingPhone,
          os: formData.spec.os || 'ANDROID',
          osVersion: formData.spec.osVersion || '',
          photos: formData.spec.photos.length > 0 ? formData.spec.photos : [],
          processor: formData.spec.processor || '',
          ram: listed(formData.spec.ram, 'ram'),
          rearCamera: formData.spec.rearCamera || '',
          refreshRate: formData.spec.refreshRate ?? undefined,
          resolution: formData.spec.resolution || '',
          screenSize: formData.spec.screenSize || '',
          screenType: formData.spec.screenType || '',
          shopWarrantyPeriod: formData.spec.shopWarrantyPeriod ?? undefined,
          storage: listed(formData.spec.storage, 'storage'),
        },
        storeId: Number(formData.storeId),
        variants,
      };

      const response = await api.patch(`/newPhones/${id}`, payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      notifySuccess('Phone Updated', response.data.message || 'Phone updated successfully');
      router.push(`/(tabs)/newPhone/NewPhoneProfile?id=${id}`);
    } catch (error: any) {
      console.error('Update Error:', error.response?.data);
      notifyError(error, { fallbackMessage: 'Failed to update phone.', title: 'Error' });
    } finally {
      setLoading(false);
    }
  };

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled || !result.assets.length) return;
    const asset = result.assets[0];
    try {
      setUploading(true);
      setProgress(0);
      const [url] = await uploadFilesToSupabaseStorage(
        [
          {
            fileName: asset.fileName,
            fileSize: asset.fileSize,
            localUri: asset.uri,
            mimeType: asset.mimeType || 'image/jpeg',
          },
        ],
        {
          accessToken,
          bucket: 'old-phone-media',
          fileNamePrefix: 'new-phone',
          folder: 'old-phones/photos',
          onProgress: (p: { progress: number }) => setProgress(p.progress),
        },
      );
      if (url) handleInputChange('basePhoto', url);
    } catch (error) {
      notifyError(error, { title: 'Failed to upload photo' });
    } finally {
      setUploading(false);
    }
  };

  const handleDeletePhone = async () => {
    try {
      await api.delete(`/newPhones/${id}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      notifySuccess('Phone Deleted', 'Phone deactivated successfully');
      router.push('/(tabs)/newPhone');
    } catch (error: any) {
      notifyError(error, { fallbackMessage: 'Failed to delete phone.', title: 'Error' });
    }
  };

  if (loading) return <Text className="p-10 text-center text-[#6B6780]">Loading…</Text>;
  if (!phone) return null;

  const setType = (index: number, key: keyof Variant, value: string) =>
    setFormData(prev => ({
      ...prev,
      variants: prev.variants.map((v, i) =>
        i === index
          ? {
              ...v,
              [key]:
                key === 'price' || key === 'stock' || key === 'stockThreshold' ? sanitizeNumericInput(value) : value,
            }
          : v,
      ),
    }));
  const baseId = Number(formData.baseVariantId);
  const extras = formData.variants
    .map((v, index) => ({ index, v }))
    .filter(({ v }) => v.isActive && !(baseId ? v.id === baseId : v.isBase));
  const heading = `mt-2 mb-2 text-lg font-extrabold ${ink}`;
  const field = (label: string, value: string, onChange: (v: string) => void, half = true, numeric = false) => (
    <View key={label} className={half ? 'w-[48.5%] mb-3' : 'w-full mb-3'}>
      <Text className={`mb-2 text-[13px] font-semibold ${muted}`}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={numeric ? 'numeric' : 'default'}
        autoCapitalize={label === 'Phone link' ? 'none' : undefined}
        className={`h-12 px-4 rounded-2xl bg-white dark:bg-gray-900 text-[15px] ${ink}`}
      />
    </View>
  );
  const row = 'flex-row flex-wrap justify-between';

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between mb-5">
          <Text onPress={() => router.back()} className="text-[15px] font-bold text-[#5B4BFF]">
            Cancel
          </Text>
          <Text className={`text-base font-bold ${ink}`}>Edit phone</Text>
          <Text onPress={uploading ? undefined : handleSubmit} className="text-[15px] font-bold text-[#5B4BFF]">
            Save
          </Text>
        </View>
        <View className="flex-row items-center mb-4">
          <PhotoBox
            uri={formData.basePhoto ?? ''}
            uploading={uploading}
            progress={progress}
            onPress={() => void pickPhoto()}
          />
          <Text className={`flex-1 text-[13px] ${muted}`}>
            {uploading ? 'Uploading photo…' : 'Tap the picture to change it.'}
          </Text>
        </View>

        {field('Brand', formData.brand, v => handleInputChange('brand', v), false)}
        {field('Model name', formData.model, v => handleInputChange('model', v), false)}

        <Text className={heading}>Base type</Text>
        <View className={row}>
          {field('RAM', formData.baseRam, v => handleInputChange('baseRam', v))}
          {field('Storage', formData.baseStorage, v => handleInputChange('baseStorage', v))}
          {field('Colour', formData.baseColor, v => handleInputChange('baseColor', v))}
          {field('Price (₹)', formData.basePrice, v => handleInputChange('basePrice', v), true, true)}
          {field('How many?', formData.baseVariantStock, v => handleInputChange('baseVariantStock', v), true, true)}
        </View>

        {extras.map(({ index, v }, n) => (
          <View key={v.id ?? `new-${index}`}>
            <View className="flex-row justify-between items-center">
              <Text className={heading}>Type {n + 2}</Text>
              <Text
                onPress={() =>
                  v.id
                    ? setFormData(prev => ({
                        ...prev,
                        variants: prev.variants.map((x, i) => (i === index ? { ...x, isActive: false } : x)),
                      }))
                    : setFormData(prev => ({ ...prev, variants: prev.variants.filter((_, i) => i !== index) }))
                }
                className="font-bold text-[#C62828]"
              >
                Remove
              </Text>
            </View>
            <View className={row}>
              {field('RAM', v.ram ?? '', x => setType(index, 'ram', x))}
              {field('Storage', v.storage ?? '', x => setType(index, 'storage', x))}
              {field('Colour', v.color ?? '', x => setType(index, 'color', x))}
              {field('Price (₹)', v.price ?? '', x => setType(index, 'price', x), true, true)}
              {field('How many?', v.stock ?? '', x => setType(index, 'stock', x), true, true)}
              {field('Alert when below', v.stockThreshold ?? '', x => setType(index, 'stockThreshold', x), true, true)}
            </View>
          </View>
        ))}
        <Text
          onPress={() =>
            setFormData(prev => ({
              ...prev,
              variants: [
                ...prev.variants,
                {
                  color: '',
                  discountId: '',
                  isActive: true,
                  isBase: false,
                  price: '',
                  ram: '8GB',
                  stock: '',
                  stockThreshold: '2',
                  storage: '128GB',
                },
              ],
            }))
          }
          className="py-3 text-center font-bold text-[#5B4BFF]"
        >
          + Add more colours / sizes
        </Text>

        <Text className={heading}>Details</Text>
        <View className={row}>
          {(
            [
              ['screenSize', 'Screen size'],
              ['screenType', 'Screen type'],
              ['battery', 'Battery'],
              ['processor', 'Processor'],
              ['rearCamera', 'Rear camera'],
              ['frontCamera', 'Front camera'],
            ] as const
          ).map(([key, label]) => field(label, String(formData.spec[key] ?? ''), v => handleSpecChange(key, v)))}
        </View>
        {field('Phone link', formData.phoneLink ?? '', v => handleInputChange('phoneLink', v), false)}
        <View className="flex-row items-center justify-between p-4 mb-4 rounded-2xl bg-white dark:bg-gray-900">
          <Text className={`font-bold ${ink}`}>Available for sale</Text>
          <Switch value={formData.availability} onValueChange={v => handleInputChange('availability', v)} />
        </View>
        <Pressable
          onPress={() => (confirmOff ? void handleDeletePhone() : setConfirmOff(true))}
          className="h-[50px] rounded-full items-center justify-center bg-[#C628281A]"
        >
          <Text className="font-bold text-[#C62828]">{confirmOff ? 'Tap again to confirm' : 'Deactivate phone'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
