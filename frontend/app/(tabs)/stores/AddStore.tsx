import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';
import { View, Text, ScrollView } from 'react-native';

import type { StoreForm } from '@/types/store.types';
import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { InputField } from '@/components/ui/InputField';
import { addStoreSchema } from '@/validation/StoreValidation';
import { Button } from '@/components/ui/Button';

const AddStore = () => {
  const { accessToken } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState<StoreForm>({
    address: '',
    city: '',
    name: '',
    pinCode: '',
    state: '',
    googleMapsLink: '',
    whatsappLink: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof StoreForm, string>>>({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    try {
      setErrors({}); // Clear previous errors
      addStoreSchema.parse(form); // Validate form
      setLoading(true);
      const response = await api.post('/stores/add', form, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      Toast.show({ text1: 'Success', text2: response.data.message, type: 'success' });
      router.replace('/(tabs)/stores');
    } catch (error: any) {
      if (error.name === 'ZodError') {
        const fieldErrors: Partial<Record<keyof StoreForm, string>> = {};
        error.errors.forEach((err: any) => {
          const field = err.path[0] as keyof StoreForm;
          fieldErrors[field] = err.message;
        });
        setErrors(fieldErrors);
        Toast.show({
          text1: 'Validation Error',
          text2: 'Please check the form for errors',
          type: 'error',
        });
      } else {
        Toast.show({
          text1: 'Error',
          text2: error.response?.data?.message || 'Failed to add store',
          type: 'error',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 4, paddingBottom: 100 }}>
        {/* Header */}
        <View className="py-2">
          <Text className="text-base font-medium text-gray-600 dark:text-gray-300 mx-auto mb-6">
            Create a New Store Location
          </Text>
        </View>

        {/* Form Card */}
        <View className="mx-4 mb-6">
          <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800 p-4">
            <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Store Information</Text>
            <View className="space-y-3">
              <InputField
                placeholder="Store Name"
                value={form.name}
                onChangeText={text => setForm({ ...form, name: text })}
                required
                error={errors.name}
              />
              <InputField
                placeholder="Street Address"
                value={form.address}
                onChangeText={text => setForm({ ...form, address: text })}
                required
                error={errors.address}
              />
              <InputField
                placeholder="City"
                value={form.city}
                onChangeText={text => setForm({ ...form, city: text })}
                required
                error={errors.city}
              />
              <InputField
                placeholder="State"
                value={form.state}
                onChangeText={text => setForm({ ...form, state: text })}
                error={errors.state}
              />
              <InputField
                placeholder="Pin Code"
                value={form.pinCode}
                onChangeText={text => setForm({ ...form, pinCode: text })}
                keyboardType="numeric"
                required
                error={errors.pinCode}
              />
              <InputField
                placeholder="Google Maps Link (optional)"
                value={form.googleMapsLink}
                onChangeText={text => setForm({ ...form, googleMapsLink: text })}
                error={errors.googleMapsLink}
              />
              <InputField
                placeholder="WhatsApp Link (optional)"
                value={form.whatsappLink}
                onChangeText={text => setForm({ ...form, whatsappLink: text })}
                error={errors.whatsappLink}
              />
            </View>
            <Button
              title="Add Store"
              onPress={handleSubmit}
              loading={loading}
              disabled={loading}
              variant="primary"
              icon="plus"
              size="small"
              iconSize={20}
              style={{ marginTop: 12 }}
            />
          </View>
        </View>
      </ScrollView>
      <Toast />
    </SafeAreaView>
  );
};

export default AddStore;
