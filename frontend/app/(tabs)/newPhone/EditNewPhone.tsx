import { useColorScheme } from 'nativewind';
import { useState, useEffect, useRef } from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { View, ActivityIndicator, ScrollView, Pressable, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { notifyError, notifySuccess } from '@/lib/toast';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';

import type { Variant } from '@/types/newPhone.types';
import type { NewPhoneFormData as FormData } from '@/types/newPhone.types';

import api from '@/services/newPhone.service';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { VariantModal } from '@/components/newPhone/VariantModal';
import { VariantsSection } from '@/components/newPhone/VariantsSection';
import { PhoneDetailsSection } from '@/components/newPhone/PhoneDetailsSection';
import { SpecificationsSection } from '@/components/newPhone/SpecificationsSection';
import { DeleteConfirmationModal } from '@/components/common/DeleteConfirmationModal';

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
  const [variantModalVisible, setVariantModalVisible] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [currentVariant, setCurrentVariant] = useState<Variant>({
    color: '',
    discountId: '',
    isActive: true,
    isBase: false,
    price: '',
    ram: '',
    stock: '',
    stockThreshold: '',
    storage: '',
  });
  const [editingVariantIndex, setEditingVariantIndex] = useState<number | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken } = useAuth();

  // Refs for form navigation
  const modelRef = useRef<TextInput>(null);
  const baseRamRef = useRef<TextInput>(null);
  const baseStorageRef = useRef<TextInput>(null);
  const baseColorRef = useRef<TextInput>(null);
  const basePriceRef = useRef<TextInput>(null);
  const baseVariantStockRef = useRef<TextInput>(null);
  const basePhotoRef = useRef<TextInput>(null);
  const phoneLinkRef = useRef<TextInput>(null);
  const discountIdRef = useRef<TextInput>(null);
  const baseVariantIdRef = useRef<TextInput>(null);
  const variantRamRef = useRef<TextInput>(null);
  const variantStorageRef = useRef<TextInput>(null);
  const variantColorRef = useRef<TextInput>(null);
  const variantPriceRef = useRef<TextInput>(null);
  const variantStockRef = useRef<TextInput>(null);
  const variantStockThresholdRef = useRef<TextInput>(null);
  const variantDiscountIdRef = useRef<TextInput>(null);

  const sanitizeNumericInput = (value: string) => value.replace(/[^0-9]/g, '');
  const numericRootFields = new Set<keyof FormData>([
    'basePrice',
    'baseVariantId',
    'baseVariantStock',
    'discountId',
    'storeId',
  ]);
  const numericVariantFields = new Set<keyof Variant>(['discountId', 'price', 'stock', 'stockThreshold']);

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
        notifyError('Failed to load phone details.', { title: 'Error' });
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
  }, [accessToken, id]);

  const handleInputChange = (key: keyof FormData, value: string | boolean | string[] | { [key: string]: string }) => {
    const nextValue =
      typeof value === 'string' && numericRootFields.has(key) ? sanitizeNumericInput(value) : value;
    setFormData(prev => ({ ...prev, [key]: nextValue }));
    setErrors(prev => ({ ...prev, [key]: '' }));
  };

  const handleSpecChange = (key: keyof FormData['spec'], value: string | number | boolean | string[]) => {
    setFormData(prev => ({
      ...prev,
      spec: { ...prev.spec, [key]: value },
    }));
    setErrors(prev => ({ ...prev, spec: '' }));
  };

  const handleVariantChange = (key: keyof Variant, value: string | boolean) => {
    const nextValue =
      typeof value === 'string' && numericVariantFields.has(key) ? sanitizeNumericInput(value) : value;
    setCurrentVariant(prev => ({ ...prev, [key]: nextValue }));
  };

  const addOrUpdateVariant = () => {
    if (
      !currentVariant.ram ||
      !currentVariant.storage ||
      !currentVariant.color ||
      !currentVariant.price ||
      !currentVariant.stock ||
      !currentVariant.stockThreshold
    ) {
      notifyError('All variant fields are required.', { title: 'Error' });
      return;
    }
    setFormData(prev => {
      const updatedVariants =
        editingVariantIndex !== null
          ? prev.variants.map((v, i) => (i === editingVariantIndex ? currentVariant : v))
          : [...prev.variants, currentVariant];
      return { ...prev, variants: updatedVariants };
    });
    setCurrentVariant({
      color: '',
      discountId: '',
      isActive: true,
      isBase: false,
      price: '',
      ram: '',
      stock: '',
      stockThreshold: '',
      storage: '',
    });
    setEditingVariantIndex(null);
    setVariantModalVisible(false);
  };

  const editVariant = (index: number) => {
    setCurrentVariant(formData.variants[index]);
    setEditingVariantIndex(index);
    setVariantModalVisible(true);
  };

  const removeVariant = (index: number) => {
    setFormData(prev => ({
      ...prev,
      variants: prev.variants.map((v, i) => (i === index ? { ...v, isActive: false } : v)),
    }));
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
        resolvedBaseVariantId ? variant.id === resolvedBaseVariantId : variant.isBase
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
          colors: formData.spec.colors.length > 0 ? formData.spec.colors : [],
          companyWarrantyPeriod: formData.spec.companyWarrantyPeriod ?? undefined,
          frontCamera: formData.spec.frontCamera || '',
          gamingPhone: formData.spec.gamingPhone,
          os: formData.spec.os || 'ANDROID',
          osVersion: formData.spec.osVersion || '',
          photos: formData.spec.photos.length > 0 ? formData.spec.photos : [],
          processor: formData.spec.processor || '',
          ram: formData.spec.ram.length > 0 ? formData.spec.ram : [],
          rearCamera: formData.spec.rearCamera || '',
          refreshRate: formData.spec.refreshRate ?? undefined,
          resolution: formData.spec.resolution || '',
          screenSize: formData.spec.screenSize || '',
          screenType: formData.spec.screenType || '',
          shopWarrantyPeriod: formData.spec.shopWarrantyPeriod ?? undefined,
          storage: formData.spec.storage.length > 0 ? formData.spec.storage : [],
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
      notifyError('Failed to update phone.', { title: 'Error' });
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePhone = async () => {
    try {
      await api.delete(`/newPhones/${id}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      notifySuccess('Phone Deleted', 'Phone deactivated successfully');
      setDeleteModalVisible(false);
      router.push('/(tabs)/newPhone');
    } catch (error: any) {
      notifyError('Failed to delete phone.', { title: 'Error' });
    }
  };

  if (loading) return <DetailSkeleton />;



  if (!phone) {
    return null;
  }

  return (
    <ScrollView className="flex-1 bg-gray-100 dark:bg-gray-900">
      <SafeAreaView className="flex-1">
        <PhoneDetailsSection
          formData={formData}
          errors={errors}
          handleInputChange={handleInputChange}
          isEditMode={true}
          inputRefs={{
            baseColor: baseColorRef as React.RefObject<TextInput>,
            basePhoto: basePhotoRef as React.RefObject<TextInput>,
            basePrice: basePriceRef as React.RefObject<TextInput>,
            baseRam: baseRamRef as React.RefObject<TextInput>,
            baseStorage: baseStorageRef as React.RefObject<TextInput>,
            baseVariantId: baseVariantIdRef as React.RefObject<TextInput>,
            baseVariantStock: baseVariantStockRef as React.RefObject<TextInput>,
            discountId: discountIdRef as React.RefObject<TextInput>,
            model: modelRef as React.RefObject<TextInput>,
            phoneLink: phoneLinkRef as React.RefObject<TextInput>,
          }}
        />
        <SpecificationsSection spec={formData.spec} handleSpecChange={handleSpecChange} />
        <VariantsSection
          variants={formData.variants}
          setVariantModalVisible={setVariantModalVisible}
          removeVariant={removeVariant}
          editVariant={editVariant}
          isEditMode={true}
        />
        <View className="mx-6 mb-8">
          <Button
            title="Save Changes"
            icon="save"
            variant="success"
            size="small"
            onPress={handleSubmit}
            accessibilityLabel="Save phone changes"
            disabled={loading}
            style={{ marginBottom: 12 }}
          />
          <Button
            title="Deactivate Phone"
            icon="trash"
            iconSize={18}
            variant="danger"
            size="small"
            onPress={() => setDeleteModalVisible(true)}
            accessibilityLabel="Deactivate phone"
            disabled={loading}
          />
        </View>

        <VariantModal
          visible={variantModalVisible}
          currentVariant={currentVariant}
          handleVariantChange={handleVariantChange}
          addOrUpdateVariant={addOrUpdateVariant}
          setVariantModalVisible={setVariantModalVisible}
          editingVariantIndex={editingVariantIndex}
          isEditMode={true}
          inputRefs={{
            color: variantColorRef as React.RefObject<TextInput>,
            discountId: variantDiscountIdRef as React.RefObject<TextInput>,
            price: variantPriceRef as React.RefObject<TextInput>,
            ram: variantRamRef as React.RefObject<TextInput>,
            stock: variantStockRef as React.RefObject<TextInput>,
            stockThreshold: variantStockThresholdRef as React.RefObject<TextInput>,
            storage: variantStorageRef as React.RefObject<TextInput>,
          }}
        />
        <DeleteConfirmationModal
          visible={deleteModalVisible}
          title="Confirm Deactivation"
          message={`Are you sure you want to deactivate ${phone.brand} ${phone.model}? This action is irreversible.`}
          confirmLabel="Deactivate"
          onCancel={() => setDeleteModalVisible(false)}
          onConfirm={handleDeletePhone}
        />
      </SafeAreaView>
    </ScrollView>
  );
}
