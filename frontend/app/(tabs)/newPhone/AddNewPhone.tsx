import { useRouter } from 'expo-router';
import { useState, useRef } from 'react';
import { useColorScheme } from 'nativewind';
import Toast from 'react-native-toast-message';
import { View, ScrollView, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Variant } from '@/types/newPhone.types';
import type { NewPhoneFormData as FormData } from '@/types/newPhone.types';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { VariantModal } from '@/components/newPhone/VariantModal';
import { DiscountSection } from '@/components/newPhone/DiscountSection';
import { VariantsSection } from '@/components/newPhone/VariantsSection';
import { PhoneDetailsSection } from '@/components/newPhone/PhoneDetailsSection';
import { SpecificationsSection } from '@/components/newPhone/SpecificationsSection';

export default function AddNewPhone() {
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
  const [loading, setLoading] = useState(false);
  const [variantModalVisible, setVariantModalVisible] = useState(false);
  const [currentVariant, setCurrentVariant] = useState<Variant>({
    color: '',
    isBase: false,
    price: '',
    ram: '',
    stock: '',
    stockThreshold: '',
    storage: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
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
  const variantRamRef = useRef<TextInput>(null);
  const variantStorageRef = useRef<TextInput>(null);
  const variantColorRef = useRef<TextInput>(null);
  const variantPriceRef = useRef<TextInput>(null);
  const variantStockRef = useRef<TextInput>(null);
  const variantStockThresholdRef = useRef<TextInput>(null);

  const handleInputChange = (key: keyof Omit<FormData, 'spec' | 'discount' | 'variants'>, value: string | boolean) => {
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

  const handleDiscountChange = (key: keyof FormData['discount'], value: string) => {
    setFormData(prev => ({
      ...prev,
      discount: { ...prev.discount, [key]: value },
    }));
    setErrors(prev => ({ ...prev, discount: '' }));
  };

  const handleVariantChange = (key: keyof Variant, value: string | boolean) => {
    setCurrentVariant(prev => ({ ...prev, [key]: value }));
  };

  const addVariant = () => {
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
    setFormData(prev => ({
      ...prev,
      variants: [...prev.variants, currentVariant],
    }));
    setCurrentVariant({
      color: '',
      isBase: false,
      price: '',
      ram: '',
      stock: '',
      stockThreshold: '',
      storage: '',
    });
    setVariantModalVisible(false);
  };

  const removeVariant = (index: number) => {
    setFormData(prev => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== index),
    }));
  };

  const validateForm = () => {
    const newErrors: Partial<Record<keyof FormData, string>> = {};
    if (!formData.brand) newErrors.brand = 'Brand is required';
    if (!formData.model) newErrors.model = 'Model is required';
    if (!formData.baseRam) newErrors.baseRam = 'Base RAM is required';
    if (!formData.baseStorage) newErrors.baseStorage = 'Base Storage is required';
    if (!formData.baseColor) newErrors.baseColor = 'Base Color is required';
    if (!formData.baseVariantStock) newErrors.baseVariantStock = 'Base Variant Stock is required';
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
        isBase: true,
        price: formData.basePrice,
        ram: formData.baseRam,
        stock: formData.baseVariantStock,
        stockThreshold: '0',
        storage: formData.baseStorage,
      };
      const variants = [
        {
          ...baseVariant,
          price: Number(baseVariant.price),
          stock: Number(baseVariant.stock),
          stockThreshold: Number(baseVariant.stockThreshold),
        },
        ...formData.variants.map(variant => ({
          ...variant,
          price: Number(variant.price),
          stock: Number(variant.stock),
          stockThreshold: Number(variant.stockThreshold),
        })),
      ];

      const payload = {
        ...formData,
        basePrice: Number(formData.basePrice),
        baseVariantId: formData.baseVariantId ? Number(formData.baseVariantId) : undefined,
        baseVariantStock: Number(formData.baseVariantStock),
        discount: formData.discount.discountType
          ? {
              ...formData.discount,
              companyDiscount: Number(formData.discount.companyDiscount) || 0,
              shopDiscount: Number(formData.discount.shopDiscount) || 0,
            }
          : undefined,
        discountId: formData.discountId ? Number(formData.discountId) : undefined,
        spec: {
          ...formData.spec,
          battery: formData.spec.battery || undefined,
          colors: formData.spec.colors.length > 0 ? formData.spec.colors : undefined,
          companyWarrantyPeriod: formData.spec.companyWarrantyPeriod || undefined,
          frontCamera: formData.spec.frontCamera || undefined,
          os: formData.spec.os || undefined,
          osVersion: formData.spec.osVersion || undefined,
          photos: formData.spec.photos.length > 0 ? formData.spec.photos : undefined,
          processor: formData.spec.processor || undefined,
          ram: formData.spec.ram.length > 0 ? formData.spec.ram : undefined,
          rearCamera: formData.spec.rearCamera || undefined,
          refreshRate: formData.spec.refreshRate || undefined,
          resolution: formData.spec.resolution || undefined,
          screenSize: formData.spec.screenSize || undefined,
          screenType: formData.spec.screenType || undefined,
          shopWarrantyPeriod: formData.spec.shopWarrantyPeriod || undefined,
          storage: formData.spec.storage.length > 0 ? formData.spec.storage : undefined,
        },
        storeId: Number(formData.storeId),
        variants: variants.length > 0 ? variants : undefined,
      };
      const response = await api.post('/newPhones/add', payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      Toast.show({
        position: 'bottom',
        text1: 'Phone Added',
        text2: response.data.message || 'Phone added successfully',
        type: 'success',
        visibilityTime: 3000,
      });
      router.push('/(tabs)/newPhone');
    } catch (error: any) {
      Toast.show({
        position: 'bottom',
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to add phone.',
        type: 'error',
        visibilityTime: 3000,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-gray-100 dark:bg-gray-900">
      <SafeAreaView className="flex-1">
        <PhoneDetailsSection
          formData={formData}
          errors={errors}
          handleInputChange={handleInputChange}
          inputRefs={{
            baseColor: baseColorRef as React.RefObject<TextInput>,
            basePhoto: basePhotoRef as React.RefObject<TextInput>,
            basePrice: basePriceRef as React.RefObject<TextInput>,
            baseRam: baseRamRef as React.RefObject<TextInput>,
            baseStorage: baseStorageRef as React.RefObject<TextInput>,
            baseVariantId: formData.baseVariantId ? (baseVariantStockRef as React.RefObject<TextInput>) : undefined,
            baseVariantStock: baseVariantStockRef as React.RefObject<TextInput>,
            discountId: formData.discountId ? (baseVariantStockRef as React.RefObject<TextInput>) : undefined,
            model: modelRef as React.RefObject<TextInput>,
            phoneLink: phoneLinkRef as React.RefObject<TextInput>,
          }}
        />
        <SpecificationsSection spec={formData.spec} handleSpecChange={handleSpecChange} />
        <DiscountSection discount={formData.discount} handleDiscountChange={handleDiscountChange} />
        <VariantsSection
          variants={formData.variants}
          setVariantModalVisible={setVariantModalVisible}
          removeVariant={removeVariant}
        />
        <View className="mx-6 mb-8">
          <Button
            title="Add Phone"
            icon="save"
            iconSize={18}
            variant="success"
            size="small"
            onPress={handleSubmit}
            accessibilityLabel="Add new phone"
            disabled={loading}
          />
        </View>

        <VariantModal
          visible={variantModalVisible}
          currentVariant={currentVariant}
          handleVariantChange={handleVariantChange}
          addOrUpdateVariant={addVariant}
          setVariantModalVisible={setVariantModalVisible}
          editingVariantIndex={null}
          inputRefs={{
            color: variantColorRef as React.RefObject<TextInput>,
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
