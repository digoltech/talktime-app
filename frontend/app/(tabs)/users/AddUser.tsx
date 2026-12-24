import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { View, Text, Pressable, ScrollView, Keyboard, Image } from 'react-native';

import type { UserForm } from '@/types/user.types';

import api from '@/services/users.service';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { formatDate, sanitize } from '@/lib/helper';
import { InputField } from '@/components/ui/InputField';
import { notifyError, notifySuccess } from '@/lib/toast';
import { StoreSelector } from '@/components/common/StoreSelector';
import { formatUploadProgress, uploadFilesToSupabaseStorage, uploadFileToSupabaseStorage } from '@/lib/supabaseStorage';

const AddUser = () => {
  const { accessToken, role, storeId } = useAuth();
  const router = useRouter();
  const isStoreManager = role === 'STORE_MANAGER';
  const [form, setForm] = useState<UserForm>({
    aadharImage: [],
    aadharNumber: '',
    address: '',
    city: '',
    dateOfBirth: '',
    email: '',
    isActive: true,
    name: '',
    panCardImage: '',
    panCardNumber: '',
    phoneNumber: '',
    pinCode: '',
    profilePicture: '',
    role: 'EMPLOYEE',
    state: '',
    storeId: null,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploadingField, setUploadingField] = useState<'aadhar' | 'pan' | 'profile' | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const uploadPickedImage = async (field: 'aadhar' | 'pan' | 'profile', fromCamera = false) => {
    try {
      setUploadingField(field);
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
            allowsMultipleSelection: field === 'aadhar',
            mediaTypes: 'images',
            quality: 0.85,
          });

      if (result.canceled || !result.assets.length) {
        return;
      }

      if (field === 'aadhar') {
        const uploadedUrls = await uploadFilesToSupabaseStorage(
          result.assets.slice(0, 2).map(asset => ({
            fileName: asset.fileName,
            fileSize: asset.fileSize,
            localUri: asset.uri,
            mimeType: asset.mimeType || 'image/jpeg',
          })),
          {
            accessToken,
            bucket: 'user-identity-documents',
            fileNamePrefix: 'aadhar',
            folder: 'users/aadhar',
            onProgress: ({ progress }) => setUploadProgress(progress),
          },
        );
        setForm(prev => ({
          ...prev,
          aadharImage: uploadedUrls,
        }));
        notifySuccess('Aadhar image(s) uploaded');
      } else if (field === 'pan') {
        const asset = result.assets[0];
        const uploaded = await uploadFileToSupabaseStorage({
          accessToken,
          bucket: 'user-identity-documents',
          fileName: asset.fileName,
          fileNamePrefix: 'pan',
          fileSize: asset.fileSize,
          folder: 'users/pan',
          localUri: asset.uri,
          mimeType: asset.mimeType || 'image/jpeg',
          onProgress: ({ progress }) => setUploadProgress(progress),
        });
        setForm(prev => ({ ...prev, panCardImage: uploaded.publicUrl }));
        notifySuccess('PAN image uploaded');
      } else {
        const asset = result.assets[0];
        const uploaded = await uploadFileToSupabaseStorage({
          accessToken,
          bucket: 'user-profile-media',
          fileName: asset.fileName,
          fileNamePrefix: 'profile',
          fileSize: asset.fileSize,
          folder: 'users/profile-pictures',
          localUri: asset.uri,
          mimeType: asset.mimeType || 'image/jpeg',
          onProgress: ({ progress }) => setUploadProgress(progress),
        });
        setForm(prev => ({ ...prev, profilePicture: uploaded.publicUrl }));
        notifySuccess('Profile picture uploaded');
      }
    } catch (uploadError) {
      notifyError(uploadError, { title: 'Failed to upload image' });
    } finally {
      setUploadingField(null);
      setUploadProgress(null);
    }
  };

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
        aadharImage: (form.aadharImage || [])
          .map(s => s.trim())
          .filter(Boolean)
          .slice(0, 2),
        aadharNumber: form.aadharNumber?.replace(/\s+/g, ''),
        address: form.address?.trim(),
        city: form.city?.trim(),
        dateOfBirth: formatDate(form.dateOfBirth),

        email: form.email.trim(),
        isActive: form.isActive,
        name: form.name.trim(),
        panCardImage: form.panCardImage?.trim(),

        panCardNumber: form.panCardNumber?.trim().toUpperCase(),

        phoneNumber: form.phoneNumber.trim(),
        pinCode: form.pinCode?.trim(),
        profilePicture: form.profilePicture?.trim(),
        role: isStoreManager ? 'EMPLOYEE' : form.role,

        state: form.state?.trim(),

        storeId: isStoreManager ? (storeId ?? undefined) : form.storeId ? Number(form.storeId) : undefined,
      };

      const payload = sanitize(mapped);

      const response = await api.post('/users/add', payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      notifySuccess('Success', response.data.message);
      router.replace('/(tabs)/users');
    } catch (err: any) {
      const apiErrors = err?.response?.data?.errors;
      const detailedMessage =
        Array.isArray(apiErrors) && apiErrors.length > 0
          ? apiErrors
              .map((e: { message?: string; path?: string }) => (e.path ? `${e.path}: ${e.message}` : e.message))
              .join(', ')
          : err?.response?.data?.message || 'Failed to add user';
      setError(detailedMessage);
      notifyError(detailedMessage, { title: 'Error' });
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
            <View className="mb-4">
              <Text className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Profile Picture</Text>
              <View className="flex-row">
                <Pressable
                  onPress={() => void uploadPickedImage('profile', true)}
                  disabled={uploadingField === 'profile'}
                  className="mr-2 flex-1 rounded-xl bg-sky-100 px-3 py-3 dark:bg-sky-900/30"
                >
                  <Text className="text-center text-xs font-semibold text-sky-700 dark:text-sky-300">
                    {uploadingField === 'profile' ? formatUploadProgress(uploadProgress) : 'Take Photo'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void uploadPickedImage('profile')}
                  disabled={uploadingField === 'profile'}
                  className="flex-1 rounded-xl bg-emerald-100 px-3 py-3 dark:bg-emerald-900/30"
                >
                  <Text className="text-center text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {uploadingField === 'profile' ? formatUploadProgress(uploadProgress) : 'Upload'}
                  </Text>
                </Pressable>
              </View>
              {!!form.profilePicture && (
                <Image
                  source={{ uri: form.profilePicture }}
                  style={{ borderRadius: 12, height: 72, marginTop: 10, width: 72 }}
                />
              )}
            </View>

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
            <View className="mb-4">
              <View className="flex-row">
                <Pressable
                  onPress={() => void uploadPickedImage('aadhar')}
                  disabled={uploadingField === 'aadhar'}
                  className="flex-1 rounded-xl bg-emerald-100 px-3 py-3 dark:bg-emerald-900/30"
                >
                  <Text className="text-center text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {uploadingField === 'aadhar' ? formatUploadProgress(uploadProgress) : 'Upload Aadhar Image(s)'}
                  </Text>
                </Pressable>
              </View>
              {!!form.aadharImage?.length && (
                <View className="mt-2 flex-row">
                  {form.aadharImage.map((uri, index) => (
                    <Image
                      key={`${uri}-${index}`}
                      source={{ uri }}
                      style={{ borderRadius: 10, height: 60, marginRight: 8, width: 60 }}
                    />
                  ))}
                </View>
              )}
            </View>
            <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-4 mt-6">PAN Card Information</Text>
            <InputField
              placeholder="PAN Card Number"
              value={form.panCardNumber || ''}
              onChangeText={text => setForm({ ...form, panCardNumber: text })}
            />
            <View className="mb-4">
              <View className="flex-row">
                <Pressable
                  onPress={() => void uploadPickedImage('pan')}
                  disabled={uploadingField === 'pan'}
                  className="flex-1 rounded-xl bg-emerald-100 px-3 py-3 dark:bg-emerald-900/30"
                >
                  <Text className="text-center text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {uploadingField === 'pan' ? formatUploadProgress(uploadProgress) : 'Upload PAN Image'}
                  </Text>
                </Pressable>
              </View>
              {!!form.panCardImage && (
                <Image
                  source={{ uri: form.panCardImage }}
                  style={{ borderRadius: 10, height: 60, marginTop: 8, width: 60 }}
                />
              )}
            </View>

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
