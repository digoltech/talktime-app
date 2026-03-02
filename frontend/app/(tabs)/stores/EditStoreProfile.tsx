import { useColorScheme } from 'nativewind';
import React, { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, Text, Pressable, ScrollView, ActivityIndicator, Modal } from 'react-native';
import { notifyError, notifySuccess } from '@/lib/toast';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';

import type { StoreForm } from '@/types/store.types';

import api from '@/services/stores.service';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/InputField';

const EditStoreProfile = () => {
  const { accessToken, role, storeId } = useAuth();
  const { id } = useLocalSearchParams();
  const effectiveStoreId = role === 'STORE_MANAGER' && storeId ? storeId : (id as string);
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState<StoreForm>({
    address: '',
    city: '',
    googleMapsLink: '',
    whatsappLink: '',
    isActive: true,
    name: '',
    pinCode: '',
    state: '',
  });
  const [initialFormData, setInitialFormData] = useState<StoreForm | null>(null);
  const [error, setError] = useState('');
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    const fetchStore = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/stores/${effectiveStoreId}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const store = response.data.data;
        const nextFormData = {
          address: store.address || '',
          city: store.city || '',
          googleMapsLink: store.googleMapsLink || '',
          whatsappLink: store.whatsappLink || '',
          isActive: store.isActive,
          name: store.name || '',
          pinCode: store.pinCode || '',
          state: store.state || '',
        };
        setFormData(nextFormData);
        setInitialFormData(nextFormData);
      } catch (err) {
        notifyError('Failed to fetch store', { title: 'Error' });
      } finally {
        setLoading(false);
      }
    };

    fetchStore();
  }, [effectiveStoreId, accessToken]);

  const handleChange = (key: string, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async () => {
    try {
      const payload = Object.fromEntries(
        Object.entries({
          address: formData.address || undefined,
          city: formData.city || undefined,
          googleMapsLink: formData.googleMapsLink || undefined,
          name: formData.name || undefined,
          pinCode: formData.pinCode || undefined,
          state: formData.state || undefined,
          whatsappLink: formData.whatsappLink || undefined,
        }).filter(([key, value]) => initialFormData?.[key as keyof StoreForm] !== value && value !== undefined),
      );

      if (!Object.keys(payload).length) {
        notifySuccess('No changes to update');
        return;
      }

      const response = await api.put(
        `/stores/${effectiveStoreId}`,
        payload,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      notifySuccess('Success', response.data.message);
      router.back();
    } catch (err: any) {
      setError('Failed to update store');
      notifyError(err, { title: 'Error' });
    }
  };

  const handleDelete = async () => {
    try {
      const response = await api.delete(`/stores/${effectiveStoreId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      notifySuccess('Success', response.data.message);
      router.replace('/(tabs)/stores');
    } catch (err: any) {
      notifyError('Failed to delete store', { title: 'Error' });
    }
  };

  const handleReactivate = async () => {
    try {
      const response = await api.put(
        `/stores/reactivate/${effectiveStoreId}`,
        {},
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      notifySuccess('Success', 'Store reactivated');
      setFormData(prev => ({ ...prev, isActive: true }));
      router.replace('/(tabs)/stores/DeactivatedStores');
    } catch (err: any) {
      notifyError('Failed to reactivate store', { title: 'Error' });
    }
  };

  const showDeleteConfirmation = () => setModalVisible(true);
  const confirmDelete = () => {
    setModalVisible(false);
    handleDelete();
  };

  if (loading) return <DetailSkeleton />;



  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} className="px-6" showsVerticalScrollIndicator={false}>
        <View className="flex-row items-center justify-between mb-4">
          <Text className="text-lg font-semibold text-gray-900 dark:text-white">Store ID: {effectiveStoreId}</Text>
          <Text className={`text-lg font-semibold ${formData.isActive ? 'text-green-600' : 'text-red-600'}`}>
            {formData.isActive ? 'Active' : 'Inactive'}
          </Text>
        </View>
        <Button
          title="View Store Users"
          variant="secondary"
          onPress={() => router.push(`/(tabs)/stores/StoreUsers?id=${effectiveStoreId}`)}
          size="small"
          icon="users"
          iconSize={20}
          style={{ marginBottom: 20, marginTop: 20 }}
        />

        <View className="bg-white dark:bg-gray-900 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 p-6">
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5">Store Information</Text>
          <InputField
            placeholder="Store Name"
            value={formData.name}
            onChangeText={text => handleChange('name', text)}
            required
          />
          <InputField
            placeholder="Street Address"
            value={formData.address}
            onChangeText={text => handleChange('address', text)}
          />
          <InputField placeholder="City" value={formData.city} onChangeText={text => handleChange('city', text)} />
          <InputField placeholder="State" value={formData.state} onChangeText={text => handleChange('state', text)} />
          <InputField
            placeholder="Pin Code"
            value={formData.pinCode}
            onChangeText={text => handleChange('pinCode', text)}
            keyboardType="numeric"
          />
          <InputField
            placeholder="Google Maps Link (optional)"
            value={formData.googleMapsLink}
            onChangeText={text => handleChange('googleMapsLink', text)}
          />
          <InputField
            placeholder="Whatsapp Link (optional)"
            value={formData.whatsappLink}
            onChangeText={text => handleChange('whatsappLink', text)}
          />

          {error && <Text className="text-red-600 dark:text-red-400 mt-4 text-center text-sm">{error}</Text>}

          <Button
            title="Update Store Details"
            onPress={handleSubmit}
            size="small"
            variant="success"
            icon="check"
            iconSize={20}
            style={{ marginLeft: 10, marginRight: 10, marginTop: 20 }}
          />

          <View className="mb-8 mt-8">
            <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-3">Danger Zone</Text>
            <View className="py-4 px-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-gray-800 rounded-xl">
              <Text className="text-red-700 dark:text-red-400 font-bold text-base mb-4">
                {formData.isActive
                  ? 'Warning: Deactivating this store is irreversible and will permanently disable their account.'
                  : 'This store is already deactivated.'}
              </Text>
              {formData.isActive ? (
                <Button
                  title="Deactivate Store"
                  onPress={showDeleteConfirmation}
                  icon="trash"
                  iconSize={20}
                  style={{ marginTop: 10 }}
                  size="small"
                  variant="danger"
                />
              ) : (
                <Button
                  title="Reactivate Store"
                  onPress={handleReactivate}
                  icon="check"
                  iconSize={20}
                  style={{ marginTop: 10 }}
                  size="small"
                  variant="success"
                />
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      <Modal
        animationType="fade"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View className="flex-1 justify-center items-center bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-11/12 max-w-md">
            <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4 text-center">
              Confirm Deactivation
            </Text>
            <Text className="text-gray-600 dark:text-gray-400 mb-6 text-center">
              Are you sure you want to deactivate this store? This action is irreversible.
            </Text>
            <View className="flex-row justify-between">
              <Pressable
                className="flex-1 mr-2 bg-gray-200 dark:bg-gray-700 rounded-xl p-3 shadow-sm"
                onPress={() => setModalVisible(false)}
              >
                <Text className="text-center text-gray-900 dark:text-gray-200 font-semibold">Cancel</Text>
              </Pressable>
              <Pressable
                className="flex-1 ml-2 bg-red-600 dark:bg-red-700 rounded-xl p-3 shadow-sm"
                onPress={confirmDelete}
              >
                <Text className="text-center text-white font-semibold">Deactivate</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default EditStoreProfile;
