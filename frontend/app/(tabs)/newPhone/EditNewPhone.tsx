import { useColorScheme } from 'nativewind';
import Toast from 'react-native-toast-message';
import { useState, useEffect, useRef } from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { View, ActivityIndicator, ScrollView, Pressable, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Variant } from '@/types/newPhone.types';
import type { NewPhoneFormData as FormData } from '@/types/newPhone.types';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { VariantModal } from '@/components/newPhone/VariantModal';
import { VariantsSection } from '@/components/newPhone/VariantsSection';
import { PhoneDetailsSection } from '@/components/newPhone/PhoneDetailsSection';
import { SpecificationsSection } from '@/components/newPhone/SpecificationsSection';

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

  useEffect(() => {
    const fetchPhone = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/newPhones/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const phoneData = response.data.newPhone;
        setPhone(phoneData);
        setFormData({
          availability: phoneData.availability,
          baseColor: phoneData.baseColor || '',
          basePhoto: phoneData.basePhoto || '',
          basePrice: phoneData.basePrice?.toString() || '',
          baseRam: phoneData.baseRam || '',
          baseStorage: phoneData.baseStorage || '',
          baseVariantId: phoneData.baseVariantId?.toString() || '',
          baseVariantStock: phoneData.baseVariantStock?.toString() || '',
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
            companyWarrantyPeriod: phoneData.spec?.companyWarrantyPeriod || '',
            frontCamera: phoneData.spec?.frontCamera || '',
            gamingPhone: phoneData.spec?.gamingPhone || false,
            os: phoneData.spec?.os || '',
            osVersion: phoneData.spec?.osVersion || '',
            photos: phoneData.spec?.photos || [],
            processor: phoneData.spec?.processor || '',
            ram: phoneData.spec?.ram || [],
            rearCamera: phoneData.spec?.rearCamera || '',
            refreshRate: phoneData.spec?.refreshRate || '',
            resolution: phoneData.spec?.resolution || '',
            screenSize: phoneData.spec?.screenSize || '',
            screenType: phoneData.spec?.screenType || '',
            shopWarrantyPeriod: phoneData.spec?.shopWarrantyPeriod || '',
            storage: phoneData.spec?.storage || [],
          },
          storeId: phoneData.store?.id || '',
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

  const handleInputChange = (key: keyof FormData, value: string | boolean | string[] | { [key: string]: string }) => {
    setFormData(prev => ({ ...prev, [key]: value }));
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
    setCurrentVariant(prev => ({ ...prev, [key]: value }));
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
      Toast.show({
        position: 'bottom',
        text1: 'Error',
        text2: 'All variant fields are required.',
        type: 'error',
        visibilityTime: 3000,
      });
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
      Toast.show({
        position: 'bottom',
        text1: 'Validation Error',
        text2: 'Please fill in all required fields correctly.',
        type: 'error',
        visibilityTime: 3000,
      });
      return;
    }

    try {
      setLoading(true);
      const baseVariant = {
        color: formData.baseColor,
        discountId: null,
        id: formData.baseVariantId ? Number(formData.baseVariantId) : undefined,
        isActive: true,
        isBase: true,
        price: Number(formData.basePrice),
        ram: formData.baseRam,
        stock: Number(formData.baseVariantStock),
        stockThreshold: 0,
        storage: formData.baseStorage,
      };
      const variants = [
        baseVariant,
        ...formData.variants.map(variant => ({
          color: variant.color,
          discountId: variant.discountId ? Number(variant.discountId) : null,
          id: variant.id,
          isActive: variant.isActive,
          isBase: variant.isBase,
          price: Number(variant.price),
          ram: variant.ram,
          stock: Number(variant.stock),
          stockThreshold: Number(variant.stockThreshold),
          storage: variant.storage,
        })),
      ];

      const payload = {
        availability: formData.availability,
        baseColor: formData.baseColor,
        basePhoto: formData.basePhoto || '',
        basePrice: Number(formData.basePrice),
        baseRam: formData.baseRam,
        baseStorage: formData.baseStorage,
        baseVariantId: formData.baseVariantId ? Number(formData.baseVariantId) : null,
        brand: formData.brand,
        discountId: formData.discountId ? Number(formData.discountId) : null,
        model: formData.model,
        phoneLink: formData.phoneLink || '',
        spec: {
          battery: formData.spec.battery || '',
          colors: formData.spec.colors.length > 0 ? formData.spec.colors : [],
          companyWarrantyPeriod: formData.spec.companyWarrantyPeriod || '0',
          frontCamera: formData.spec.frontCamera || '',
          gamingPhone: formData.spec.gamingPhone,
          os: formData.spec.os || 'ANDROID',
          osVersion: formData.spec.osVersion || '',
          photos: formData.spec.photos.length > 0 ? formData.spec.photos : [],
          processor: formData.spec.processor || '',
          ram: formData.spec.ram.length > 0 ? formData.spec.ram : [],
          rearCamera: formData.spec.rearCamera || '',
          refreshRate: formData.spec.refreshRate || '',
          resolution: formData.spec.resolution || '',
          screenSize: formData.spec.screenSize || '',
          screenType: formData.spec.screenType || '',
          shopWarrantyPeriod: formData.spec.shopWarrantyPeriod || '0',
          storage: formData.spec.storage.length > 0 ? formData.spec.storage : [],
        },
        storeId: Number(formData.storeId),
        variants: variants.length > 0 ? variants : [],
      };

      const response = await api.patch(`/newPhones/${id}`, payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      Toast.show({
        position: 'bottom',
        text1: 'Phone Updated',
        text2: response.data.message || 'Phone updated successfully',
        type: 'success',
        visibilityTime: 3000,
      });
      router.push(`/(tabs)/newPhone/NewPhoneProfile?id=${id}`);
    } catch (error: any) {
      console.error('Update Error:', error.response?.data);
      Toast.show({
        position: 'bottom',
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to update phone.',
        type: 'error',
        visibilityTime: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePhone = async () => {
    Alert.alert(
      'Confirm Deletion',
      `Are you sure you want to delete ${phone?.brand} ${phone?.model}? This action cannot be undone.`,
      [
        {
          style: 'cancel',
          text: 'Cancel',
        },
        {
          onPress: async () => {
            try {
              await api.delete(`/newPhones/${id}`, {
                headers: { Authorization: `Bearer ${accessToken}` },
              });
              Toast.show({
                position: 'bottom',
                text1: 'Phone Deleted',
                text2: 'Phone deactivated successfully',
                type: 'success',
              });
              router.push('/(tabs)/newPhone');
            } catch (error: any) {
              Toast.show({
                position: 'bottom',
                text1: 'Error',
                text2: error.response?.data?.message || 'Failed to delete phone.',
                type: 'error',
              });
            }
          },
          style: 'destructive',
          text: 'Delete',
        },
      ],
      { cancelable: true },
    );
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-gray-100 dark:bg-gray-900 justify-center items-center">
        <ActivityIndicator size="large" color="#8b5cf6" />
      </SafeAreaView>
    );
  }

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
            title="Delete Phone"
            icon="trash"
            iconSize={18}
            variant="danger"
            size="small"
            onPress={handleDeletePhone}
            accessibilityLabel="Delete phone"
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
      </SafeAreaView>
    </ScrollView>
  );
}
