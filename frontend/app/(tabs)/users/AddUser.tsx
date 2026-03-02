import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { View, Text, Pressable, ScrollView, Keyboard } from 'react-native';
import { notifyError, notifySuccess } from '@/lib/toast';
import type { UserForm } from '@/types/user.types';

import api from '@/services/users.service';
import { useAuth } from '@/context/AuthContext';
import { InputField } from '@/components/ui/InputField';
import { StoreSelector } from '@/components/common/StoreSelector';
import { formatDate, sanitize } from '@/lib/helper';
import { Button } from '@/components/ui/Button';

const AddUser = () => {
  const { accessToken, role, storeId } = useAuth();
  const router = useRouter();
  const isStoreManager = role === 'STORE_MANAGER';
  const [form, setForm] = useState<UserForm>({
    address: '',
    city: '',
    dateOfBirth: '',
    email: '',
    isActive: true,
    name: '',
    phoneNumber: '',
    pinCode: '',
    profilePicture: '',
    role: 'EMPLOYEE',
    state: '',
    storeId: null,
    aadharImage: [],
    aadharNumber: '',
    panCardImage: '',
    panCardNumber: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAddUser = async () => {
    if (!form.name || !form.email || !form.phoneNumber) {
      setError('Name, Email, and Phone Number are required');
      return;
    }
    if (isStoreManager && !storeId) {
      setError('Your account is not assigned to a store');
      return;
    }
    setLoading(true);
    try {
      Keyboard.dismiss();
      setError('');

      const mapped = {
        name: form.name,
        email: form.email,
        phoneNumber: form.phoneNumber,
        role: isStoreManager ? 'EMPLOYEE' : form.role,
        storeId: isStoreManager
          ? storeId ?? undefined
          : form.storeId
            ? Number(form.storeId)
            : undefined,

        address: form.address,
        city: form.city,
        state: form.state,
        pinCode: form.pinCode,

        dateOfBirth: formatDate(form.dateOfBirth),

        aadharNumber: form.aadharNumber,
        panCardNumber: form.panCardNumber,
        profilePicture: form.profilePicture,
        panCardImage: form.panCardImage,

        aadharImage: (form.aadharImage || [])
          .map(s => s.trim())
          .filter(Boolean)
          .slice(0, 2),

        isActive: form.isActive,
      };

      const payload = sanitize(mapped);

      const response = await api.post('/users/add', payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      notifySuccess('Success', response.data.message);
      router.replace('/(tabs)/users');
    } catch (err: any) {
      setError('Failed to add user');
      notifyError(err, { title: 'Error' });
    } finally {
      setLoading(false);
    }
  };

  const handleSelectStore = (selectedStoreId: string) => {
    setForm({ ...form, storeId: selectedStoreId });
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 6, paddingBottom: 100 }}>
        <View className="mx-0 mb-6">
          <View className="bg-white dark:bg-gray-900 rounded-3xl  border border-gray-100 dark:border-gray-800 p-6">
            {/* Basic Information */}
            <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Basic Information</Text>
            <InputField
              placeholder="Full Name"
              value={form.name}
              onChangeText={text => setForm({ ...form, name: text })}
              required
            />
            <InputField
              placeholder="Email Address"
              value={form.email}
              onChangeText={text => setForm({ ...form, email: text })}
              keyboardType="email-address"
              required
            />
            <InputField
              placeholder="Phone Number"
              value={form.phoneNumber}
              onChangeText={text => setForm({ ...form, phoneNumber: text })}
              keyboardType="phone-pad"
              required
            />
            <InputField
              placeholder="Date of Birth"
              value={form.dateOfBirth}
              onChangeText={text => setForm({ ...form, dateOfBirth: text })}
            />
            <InputField
              placeholder="Profile Picture URL"
              value={form.profilePicture}
              onChangeText={text => setForm({ ...form, profilePicture: text })}
            />

            {/* Role & Store */}
            <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4 mt-6">Role & Assignment</Text>
            {isStoreManager ? (
              <View className="mb-5">
                <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
                  Store managers can only create employees in their assigned store.
                </Text>
                <Text className="text-base text-gray-700 dark:text-gray-300">Role: EMPLOYEE</Text>
                <Text className="text-base text-gray-700 dark:text-gray-300 mt-2">
                  Store: {storeId ? `ID ${storeId}` : 'Not assigned'}
                </Text>
              </View>
            ) : (
              <>
                <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
                  By default, the user will be an employee*
                </Text>
                <View className="flex-col gap-4 mb-5">
                  {['EMPLOYEE', 'ADMIN', 'STORE_MANAGER'].map(role => (
                    <Pressable
                      key={role}
                      className={`flex-1 p-3 border-2 rounded-xl ${
                        form.role === role
                          ? 'bg-primary border-primary mx-3'
                          : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 ml-3 mr-3'
                      }`}
                      onPress={() => setForm({ ...form, role: role as 'ADMIN' | 'EMPLOYEE' | 'STORE_MANAGER' })}
                    >
                      <Text
                        className={`text-center font-semibold ${
                          form.role === role ? 'text-white' : 'text-gray-700 dark:text-gray-300'
                        }`}
                      >
                        {role.replace('_', ' ')}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <StoreSelector onSelectStore={handleSelectStore} selectedStoreId={form.storeId || undefined} />
              </>
            )}

            <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-4 mt-6">
              AADHAR Card Information
            </Text>
            <InputField
              placeholder="Aadhar Card Number"
              value={form.aadharNumber}
              onChangeText={text => setForm({ ...form, aadharNumber: text })}
            />
            <InputField
              placeholder="Aadhar Card Image URL"
              value={(form.aadharImage || []).join(', ')}
              onChangeText={text => setForm({ ...form, aadharImage: text.split(',').map(img => img.trim()) })}
              multiline
            />
            <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-4 mt-6">PAN Card Information</Text>
            <InputField
              placeholder="PAN Card Number"
              value={form.panCardNumber || ''}
              onChangeText={text => setForm({ ...form, panCardNumber: text })}
            />
            <InputField
              placeholder="PAN Card Image URL"
              value={form.panCardImage}
              onChangeText={text => setForm({ ...form, panCardImage: text })}
              multiline
            />

            {/* Address */}
            <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4 mt-6">Address Information</Text>
            <InputField
              placeholder="Street Address"
              value={form.address}
              onChangeText={text => setForm({ ...form, address: text })}
            />
            <View className="flex-row">
              <View className="flex-1">
                <InputField
                  placeholder="City"
                  value={form.city}
                  onChangeText={text => setForm({ ...form, city: text })}
                />
              </View>
              <View className="flex-1 mx-3">
                <InputField
                  placeholder="State"
                  value={form.state}
                  onChangeText={text => setForm({ ...form, state: text })}
                />
              </View>
            </View>
            <InputField
              placeholder="Pin Code"
              value={form.pinCode}
              onChangeText={text => setForm({ ...form, pinCode: text })}
              keyboardType="numeric"
            />

            {/* Error & Button */}
            {error ? (
              <View className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl">
                <Text className="text-red-700 dark:text-red-400 text-sm text-center">{error}</Text>
              </View>
            ) : null}
            <Button title="Add User" onPress={handleAddUser} loading={loading} variant="primary" size="small" />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default AddUser;
