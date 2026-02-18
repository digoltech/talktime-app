import { useState, useEffect } from 'react';
import { useColorScheme } from 'nativewind';
import Toast from 'react-native-toast-message';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { View, Text, ActivityIndicator, ScrollView, Image, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';

interface NewPhone {
  id: number;
  brand: string;
  model: string;
  baseRam: string;
  baseColor: string;
  basePrice: number;
  createdAt: string;
  updatedAt: string;
  totalStock: number;
  baseStorage: string;
  availability: boolean;
  basePhoto: string | null;
  phoneLink: string | null;
  store: { id: number; name: string };
  addedBy: { id: number; name: string };
  discount: {
    id: number;
    discountType: string;
    discountCardType: string | null;
    discountDuration: string | null;
    companyDiscount: number;
    shopDiscount: number;
  } | null;
  variants: {
    id: number;
    ram: string;
    storage: string;
    color: string;
    price: number;
    stock: number;
    stockThreshold: number;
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
    refreshRate: number | null;
    os: string | null;
    osVersion: string | null;
    battery: string | null;
    processor: string | null;
    frontCamera: string | null;
    rearCamera: string | null;
    gamingPhone: boolean;
    companyWarrantyPeriod: string | null;
    shopWarrantyPeriod: string | null;
  } | null;
}

export default function NewPhoneProfile() {
  const [phone, setPhone] = useState<NewPhone | null>(null);
  const [loading, setLoading] = useState(true);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken, role } = useAuth();

  useEffect(() => {
    const fetchPhone = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/newPhones/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        setPhone(response.data.newPhone);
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
        text2: 'Please log in to view phone details.',
        type: 'error',
        visibilityTime: 3000,
      });
      router.push('/auth/login');
    }
  }, [accessToken, id]);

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
        {/* Header Section */}
        <View className="relative px-6 pt-6 pb-8">
          <View className="items-center mb-6">
            {phone.basePhoto ? (
              <Image
                source={{ uri: phone.basePhoto }}
                className="w-40 h-44 rounded-2xl border-4 border-white dark:border-gray-800 shadow-lg"
              />
            ) : (
              <View className="w-40 h-40 rounded-2xl bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900 dark:to-purple-900 items-center justify-center border-4 border-white dark:border-gray-800 shadow-lg">
                <FontAwesome name="mobile" size={64} color="#8b5cf6" />
                <Text className="text-sm text-gray-600 dark:text-gray-300 mt-2">No Image</Text>
              </View>
            )}
            <Text className="text-3xl font-bold text-gray-900 dark:text-white mt-6">
              {phone.brand} {phone.model}
            </Text>
            <Text className="text-lg font-bold text-gray-600 dark:text-gray-300 mt-2">
              Available at Store :{phone.store.name} (ID: {phone.store.id})
            </Text>
            <View
              className={`mt-4 px-4 py-2 rounded-full ${
                phone.availability ? 'bg-green-100 dark:bg-green-900' : 'bg-red-100 dark:bg-red-900'
              }`}
            >
              <Text
                className={`text-sm font-medium ${
                  phone.availability ? 'text-green-800 dark:text-green-200' : 'text-red-800 dark:text-red-200'
                }`}
              >
                {phone.availability ? 'Available' : 'Unavailable'}
              </Text>
            </View>
          </View>
        </View>

        {/* Basic Information Section */}
        <View className="mx-6 mb-8">
          <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-4 px-2 tracking-wider uppercase">
            Basic Information
          </Text>
          <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-800">
            <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
              <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Base Configuration</Text>
              <Text className="text-lg font-semibold text-gray-900 dark:text-white">
                {phone.baseRam} RAM • {phone.baseStorage} Storage
              </Text>
              <Text className="text-base text-gray-600 dark:text-gray-300 mt-1">{phone.baseColor}</Text>
            </View>
            <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
              <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Base Price</Text>
              <Text className="text-2xl font-bold text-gray-900 dark:text-white">₹{phone.basePrice.toFixed(2)}</Text>
            </View>
            <View className="px-6 py-6">
              <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Total All Variant Stock</Text>
              <View className="flex-row items-center">
                <Text
                  className={`text-lg font-semibold ${
                    phone.totalStock < 5 ? 'text-red-500' : 'text-gray-900 dark:text-white'
                  }`}
                >
                  {phone.totalStock} units
                </Text>
                {phone.totalStock < 5 && (
                  <View className="ml-3 bg-red-100 dark:bg-red-900 px-2 py-1 rounded-full">
                    <Text className="text-xs font-medium text-red-800 dark:text-red-200">Low Stock</Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        </View>

        {/* Specifications Section */}
        {phone.spec && (
          <View className="mx-6 mb-8">
            <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-4 px-2 tracking-wider uppercase">
              Specifications
            </Text>
            <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-800">
              {phone.spec.ram.length > 0 && (
                <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
                  <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">RAM Options</Text>
                  <Text className="text-base font-medium text-gray-900 dark:text-white">
                    {phone.spec.ram.join(' • ')}
                  </Text>
                </View>
              )}
              {phone.spec.storage.length > 0 && (
                <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
                  <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Storage Options</Text>
                  <Text className="text-base font-medium text-gray-900 dark:text-white">
                    {phone.spec.storage.join(' • ')}
                  </Text>
                </View>
              )}
              {phone.spec.colors.length > 0 && (
                <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
                  <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Color Options</Text>
                  <Text className="text-base font-medium text-gray-900 dark:text-white">
                    {phone.spec.colors.join(' • ')}
                  </Text>
                </View>
              )}
              {phone.spec.resolution && (
                <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
                  <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Resolution</Text>
                  <Text className="text-base font-medium text-gray-900 dark:text-white">{phone.spec.resolution}</Text>
                </View>
              )}
              {phone.spec.screenType && (
                <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
                  <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Screen Type</Text>
                  <Text className="text-base font-medium text-gray-900 dark:text-white">{phone.spec.screenType}</Text>
                </View>
              )}
              {phone.spec.screenSize && (
                <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
                  <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Screen Size</Text>
                  <Text className="text-base font-medium text-gray-900 dark:text-white">{phone.spec.screenSize}</Text>
                </View>
              )}
              {phone.spec.refreshRate && (
                <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
                  <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Refresh Rate (Hz)</Text>
                  <Text className="text-base font-medium text-gray-900 dark:text-white">
                    {phone.spec.refreshRate} (Hz)
                  </Text>
                </View>
              )}
              {phone.spec.processor && (
                <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
                  <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Processor</Text>
                  <Text className="text-base font-medium text-gray-900 dark:text-white">{phone.spec.processor}</Text>
                </View>
              )}
              {phone.spec.battery && (
                <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
                  <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Battery</Text>
                  <Text className="text-base font-medium text-gray-900 dark:text-white">{phone.spec.battery}</Text>
                </View>
              )}
              {phone.spec.rearCamera && (
                <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
                  <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Rear Camera</Text>
                  <Text className="text-base font-medium text-gray-900 dark:text-white">{phone.spec.rearCamera}</Text>
                </View>
              )}
              {phone.spec.frontCamera && (
                <View className="px-6 py-6">
                  <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Front Camera</Text>
                  <Text className="text-base font-medium text-gray-900 dark:text-white">{phone.spec.frontCamera}</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Variants Section */}
        {phone.variants.length > 0 && (
          <View className="mx-6 mb-8">
            <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-4 px-2 tracking-wider uppercase">
              Variants ({phone.variants.length})
            </Text>
            <View className="space-y-4">
              {phone.variants.map((variant, index) => (
                <View
                  key={variant.id}
                  className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-800 my-2"
                >
                  <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
                    <View className="flex-row items-center justify-between">
                      <View className="flex-1">
                        <Text className="text-sm text-gray-500 dark:text-gray-400 mb-1">
                          Variant {index + 1} {variant.isBase ? '• Base Configuration' : ''}
                        </Text>
                        <Text className="text-lg font-semibold text-gray-900 dark:text-white">
                          {variant.ram} RAM • {variant.storage} Storage
                        </Text>
                        <Text className="text-base text-gray-600 dark:text-gray-300 mt-1">{variant.color}</Text>
                      </View>
                      {variant.isBase && (
                        <View className="bg-blue-100 dark:bg-blue-900 px-3 py-1 rounded-full">
                          <Text className="text-xs font-medium text-blue-800 dark:text-blue-200">Base</Text>
                        </View>
                      )}
                    </View>
                  </View>
                  <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
                    <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Price</Text>
                    <Text className="text-xl font-bold text-gray-900 dark:text-white">₹{variant.price.toFixed(2)}</Text>
                  </View>
                  <View className="px-6 py-6 border-b border-gray-100 dark:border-gray-800">
                    <Text className="text-sm text-gray-500 dark:text-gray-400 mb-2">Stock Status</Text>
                    <View className="flex-row items-center">
                      <Text
                        className={`text-lg font-semibold ${
                          variant.stock < variant.stockThreshold ? 'text-red-500' : 'text-gray-900 dark:text-white'
                        }`}
                      >
                        {variant.stock} units
                      </Text>
                      {variant.stock < variant.stockThreshold && (
                        <View className="ml-3 bg-red-100 dark:bg-red-900 px-2 py-1 rounded-full">
                          <Text className="text-xs font-medium text-red-800 dark:text-red-200">Low Stock</Text>
                        </View>
                      )}
                    </View>
                    <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      Threshold: {variant.stockThreshold} units
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}
        <View className="mx-6 mb-8">
          <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-4 px-2 tracking-wider uppercase">
            Actions
          </Text>
          <View className="space-y-3">
            <Button
              title="Edit Phone"
              icon="edit"
              variant="primary"
              size="small"
              onPress={() => router.push(`/(tabs)/newPhone/EditNewPhone?id=${id}`)}
              accessibilityLabel={`Edit ${phone.brand} ${phone.model}`}
              style={{ marginBottom: 10, marginTop: 10 }}
            />
          </View>
        </View>
      </SafeAreaView>
    </ScrollView>
  );
}
