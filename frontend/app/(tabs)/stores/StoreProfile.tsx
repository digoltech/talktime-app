import { useColorScheme } from 'nativewind';
import Toast from 'react-native-toast-message';
import React, { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, Text, ScrollView, ActivityIndicator } from 'react-native';

import type { StoreForm } from '@/types/store.types';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';

const StoreProfile = () => {
  const { accessToken } = useAuth();
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [loading, setLoading] = useState(true);
  const [storeData, setStoreData] = useState<StoreForm>({
    address: '',
    city: '',
    googleMapsLink: '',
    whatsappLink: '',
    isActive: true,
    name: '',
    pinCode: '',
    state: '',
  });

  useEffect(() => {
    const fetchStore = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/stores/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const store = response.data.store;
        setStoreData({
          address: store.address || '',
          city: store.city || '',
          isActive: store.isActive,
          name: store.name || '',
          pinCode: store.pinCode || '',
          state: store.state || '',
          googleMapsLink: store.googleMapsLink || '',
          whatsappLink: store.whatsappLink || '',
        });
      } catch (err) {
        Toast.show({ text1: 'Error', text2: 'Failed to fetch store', type: 'error' });
      } finally {
        setLoading(false);
      }
    };

    fetchStore();
  }, [id, accessToken]);

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950 items-center justify-center">
        <View className="items-center">
          <ActivityIndicator size="large" color="#8b5cf6" />
          <Text className="text-gray-600 dark:text-gray-300 mt-4 text-lg font-medium">Loading store profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} className="px-5" showsVerticalScrollIndicator={false}>
        <View className="py-6 bg-gray-50 dark:bg-gray-950 shadow-md">
          <View className="flex-row items-center justify-between px-4">
            <View className="flex-1 items-center">
              <Text className="text-3xl font-extrabold text-gray-900 dark:text-white">
                {storeData.name || 'Store Profile'}
              </Text>
              <Text className="text-gray-500 dark:text-gray-400 text-sm mt-1">Store details</Text>
            </View>
            <View className="w-12 h-12" />
          </View>
        </View>

        <View className=" bg-gray-50 dark:bg-gray-950 flex-row items-center justify-between px-4 mt-4 mb-2">
          <Text className="text-lg font-semibold text-gray-900 dark:text-white">Store ID: {id}</Text>
          <View
            className={`flex-row items-center px-3 py-1 rounded-full ${
              storeData.isActive ? 'bg-green-100 dark:bg-green-900/30' : 'bg-red-100 dark:bg-red-900/30'
            }`}
          >
            <View className={`w-2 h-2 rounded-full mr-2 ${storeData.isActive ? 'bg-green-500' : 'bg-red-500'}`} />
            <Text
              className={`text-sm font-medium ${
                storeData.isActive ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'
              }`}
            >
              {storeData.isActive ? 'Active' : 'Inactive'}
            </Text>
          </View>
        </View>

        <Button
          title="View Store Users"
          variant="secondary"
          onPress={() => router.push(`/(tabs)/stores/StoreUsers?id=${id}`)}
          size="small"
          icon="users"
          iconSize={20}
          style={{ marginBottom: 20, marginHorizontal: 8, marginTop: 20 }}
        />

        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 mx-2 mb-6">
          <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4">Store Information</Text>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Store Name</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{storeData.name}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Street Address</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
              {storeData.address || 'Not provided'}
            </Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">City</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{storeData.city || 'Not provided'}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">State</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{storeData.state || 'Not provided'}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-200">Pin Code</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
              {storeData.pinCode || 'Not provided'}
            </Text>
          </View>
          <View className="mb-4">
            <Text className="text-base font-bold text-gray-600 dark:text-gray-400">Store Links</Text>
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Whatsapp Links</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 my-2">
              {storeData.whatsappLink || 'Not provided'}
            </Text>
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Google Map Location Links</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 my-2">
              {storeData.googleMapsLink || 'Not provided'}
            </Text>
          </View>
        </View>

        <Button
          title="Edit Store"
          onPress={() => router.push(`/stores/EditStoreProfile?id=${id}`)}
          icon="pencil"
          iconSize={20}
          style={{ marginBottom: 24, marginHorizontal: 8 }}
          size="small"
          variant="primary"
        />
      </ScrollView>
      <Toast />
    </SafeAreaView>
  );
};

export default StoreProfile;
