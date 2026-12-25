import { useColorScheme } from 'nativewind';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, Text, Pressable, ScrollView, Image } from 'react-native';

import type { UserForm } from '@/types/user.types';

import api from '@/services/users.service';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/InputField';
import { notifyError, notifySuccess } from '@/lib/toast';
import { StoreSelector } from '@/components/common/StoreSelector';
import { DetailSkeleton } from '@/components/feedback/DetailSkeleton';
import { DeleteConfirmationModal } from '@/components/common/DeleteConfirmationModal';
import { formatUploadProgress, uploadFilesToSupabaseStorage, uploadFileToSupabaseStorage } from '@/lib/supabaseStorage';

const EditUserProfile = () => {
  const { accessToken, role } = useAuth();
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState<UserForm>({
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
    storeName: '',
  });
  const [initialFormData, setInitialFormData] = useState<UserForm | null>(null);
  const [error, setError] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [uploadingField, setUploadingField] = useState<'aadhar' | 'pan' | 'profile' | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const isStoreManager = role === 'STORE_MANAGER';

  useEffect(() => {
    const fetchUser = async () => {
      setLoading(true);
      try {
        const response = await api.get(`/users/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const user = response.data.user;
        const nextFormData = {
          aadharImage: user?.aadharImage || [],
          aadharNumber: user?.aadharNumber || '',
          address: user.address || '',
          city: user.city || '',
          dateOfBirth: user.dateOfBirth || '',
          email: user.email || '',
          isActive: user.isActive,
          name: user.name || '',
          panCardImage: user?.panCardImage || '',
          panCardNumber: user?.panCardNumber || '',
          phoneNumber: user.phoneNumber || '',
          pinCode: user.pinCode || '',
          profilePicture: user.profilePicture || '',
          role: user.role || 'EMPLOYEE',
          state: user.state || '',
          storeId: user.storeId?.toString() || null,
          storeName: user.store?.name || '',
        };
        setFormData(nextFormData);
        setInitialFormData(nextFormData);
      } catch {
        notifyError('Failed to fetch user', { title: 'Error' });
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [id, accessToken]);

  const handleChange = (key: string, value: any) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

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
        handleChange('aadharImage', uploadedUrls);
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
        handleChange('panCardImage', uploaded.publicUrl);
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
        handleChange('profilePicture', uploaded.publicUrl);
        notifySuccess('Profile picture uploaded');
      }
    } catch (uploadError) {
      notifyError(uploadError, { title: 'Failed to upload image' });
    } finally {
      setUploadingField(null);
      setUploadProgress(null);
    }
  };

  const handleSubmit = async () => {
    try {
      const payload = Object.fromEntries(
        Object.entries({
          aadharImage: formData.aadharImage?.length ? formData.aadharImage : undefined,
          aadharNumber: formData.aadharNumber || undefined,
          address: formData.address || undefined,
          city: formData.city || undefined,
          dateOfBirth: formData.dateOfBirth || undefined,
          email: formData.email || undefined,
          name: formData.name || undefined,
          panCardImage: formData.panCardImage || undefined,
          panCardNumber: formData.panCardNumber || undefined,
          phoneNumber: formData.phoneNumber || undefined,
          pinCode: formData.pinCode || undefined,
          profilePicture: formData.profilePicture || undefined,
          role: isStoreManager ? undefined : formData.role,
          state: formData.state || undefined,
          storeId: isStoreManager
            ? undefined
            : formData.storeId
              ? Number(formData.storeId)
              : formData.storeId === null
                ? null
                : undefined,
        }).filter(([key, value]) => {
          if (value === undefined) return false;
          const initialValue = initialFormData?.[key as keyof UserForm];
          const comparableInitialValue =
            key === 'storeId' && typeof initialValue === 'string' ? Number(initialValue) : initialValue;
          return Array.isArray(value)
            ? JSON.stringify(initialValue || []) !== JSON.stringify(value)
            : comparableInitialValue !== value;
        }),
      );

      if (!Object.keys(payload).length) {
        notifySuccess('No changes to update');
        return;
      }

      const response = await api.put(`/users/${id}`, payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      notifySuccess('Success', response.data.message);
      router.back();
    } catch (err: any) {
      setError('Failed to update user');
      notifyError(err, { title: 'Error' });
    }
  };

  const handleDelete = async () => {
    try {
      const response = await api.delete(`/users/${id}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      notifySuccess('Success', response.data.message);
      router.replace('/(tabs)/users');
    } catch {
      notifyError('Failed to delete user', { title: 'Error' });
    }
  };

  const handleReactivate = async () => {
    try {
      await api.put(
        `/users/reactivate/${id}`,
        {},
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      notifySuccess('Success', 'User reactivated');
      setFormData(prev => ({ ...prev, isActive: true }));
      router.replace('/(tabs)/users');
    } catch {
      notifyError('Failed to reactivate user', { title: 'Error' });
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
        {/* Header */}
        <View className="pt-6 pb-6">
          <View className="flex-row items-center justify-between mb-3">
            <Pressable
              onPress={() => router.back()}
              className="w-10 h-10 rounded-full bg-white dark:bg-gray-800 items-center justify-center shadow-md"
            >
              <FontAwesome name="arrow-left" size={18} color={isDark ? '#D1D5DB' : '#4B5563'} />
            </Pressable>
            <View className="flex-1 items-center">
              <Text className="text-2xl font-bold text-gray-900 dark:text-white">Edit User Profile</Text>
            </View>
            <Pressable
              onPress={showDeleteConfirmation}
              className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900 items-center justify-center shadow-md"
            >
              <FontAwesome name="trash" size={18} color={isDark ? '#FCA5A5' : '#DC2626'} />
            </Pressable>
          </View>
          <Text className="text-gray-500 dark:text-gray-400 text-center text-base">Update team member details</Text>
        </View>

        <View className="bg-white dark:bg-gray-900 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 p-6">
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5">Basic Information</Text>
          <InputField
            placeholder="Full Name"
            value={formData.name}
            onChangeText={text => handleChange('name', text)}
            required
          />
          <InputField
            placeholder="Email Address"
            value={formData.email}
            onChangeText={text => handleChange('email', text)}
            keyboardType="email-address"
            required
          />
          <InputField
            placeholder="Phone Number"
            value={formData.phoneNumber}
            onChangeText={text => handleChange('phoneNumber', text)}
            keyboardType="phone-pad"
            required
          />
          <InputField
            placeholder="Date of Birth"
            value={formData.dateOfBirth}
            onChangeText={text => handleChange('dateOfBirth', text)}
          />
          <View className="mb-4">
            <Text className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">Profile Picture</Text>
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
            {!!formData.profilePicture && (
              <Image
                source={{ uri: formData.profilePicture }}
                style={{ borderRadius: 12, height: 72, marginTop: 10, width: 72 }}
              />
            )}
          </View>
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5 mt-8">Role & Assignment</Text>
          {isStoreManager ? (
            <View className="mb-6">
              <Text className="text-gray-600 dark:text-gray-400 mb-2">Role</Text>
              <Text className="text-base text-gray-900 dark:text-gray-200 mb-4">{formData.role}</Text>
              <Text className="text-gray-600 dark:text-gray-400 mb-2">Store Assignment</Text>
              <Text className="text-base text-gray-900 dark:text-gray-200">
                {formData.storeId ? `ID: ${formData.storeId} ${formData.storeName}` : 'Not assigned'}
              </Text>
            </View>
          ) : (
            <>
              <View className="flex-column gap-4 mb-6">
                {['EMPLOYEE', 'ADMIN', 'STORE_MANAGER'].map(optionRole => (
                  <Pressable
                    key={optionRole}
                    onPress={() => handleChange('role', optionRole)}
                    className={`flex-1 py-3 rounded-xl items-center justify-center border ${
                      formData.role === optionRole
                        ? 'bg-primary/20 border-primary'
                        : 'bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700'
                    }`}
                  >
                    <Text
                      className={`font-medium ${
                        formData.role === optionRole ? 'text-white' : 'text-gray-700 dark:text-gray-300'
                      }`}
                    >
                      {optionRole.replace('_', ' ')}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5 mt-8">
                Current Store Assignment
              </Text>
              <Text className="text-gray-600 dark:text-gray-400 mb-2">
                Current Store {formData.storeId ? `ID: ${formData.storeId} ${formData.storeName}` : 'Not assigned'}
              </Text>
              <Text className="text-gray-600 dark:text-gray-400 mt-6 mb-2">Change Store</Text>
              <StoreSelector
                onSelectStore={selectedStoreId => handleChange('storeId', selectedStoreId)}
                selectedStoreId={formData.storeId || undefined}
              />
            </>
          )}

          <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4 mt-6">Aadhar & PAN Details</Text>
          <InputField
            placeholder="Aadhar Number"
            value={formData.aadharNumber}
            onChangeText={text => handleChange('aadharNumber', text)}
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
            {!!formData.aadharImage?.length && (
              <View className="mt-2 flex-row">
                {formData.aadharImage.map((uri, index) => (
                  <Image
                    key={`${uri}-${index}`}
                    source={{ uri }}
                    style={{ borderRadius: 10, height: 60, marginRight: 8, width: 60 }}
                  />
                ))}
              </View>
            )}
          </View>
          <InputField
            placeholder="PAN Card Number"
            value={formData.panCardNumber || ''}
            onChangeText={text => handleChange('panCardNumber', text)}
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
            {!!formData.panCardImage && (
              <Image
                source={{ uri: formData.panCardImage }}
                style={{ borderRadius: 10, height: 60, marginTop: 8, width: 60 }}
              />
            )}
          </View>
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5 mt-8">Address Information</Text>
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
          {error && <Text className="text-red-600 dark:text-red-400 mt-4 text-center text-sm">{error}</Text>}
          <Button
            title="Update User"
            onPress={handleSubmit}
            icon="check"
            iconSize={20}
            style={{ marginTop: 10 }}
            size="medium"
            variant="success"
          />
          <View className="mb-8 mt-8">
            <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-3">Danger Zone</Text>
            <View className="py-4 px-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-gray-800 rounded-xl">
              <Text className="text-red-700 dark:text-red-400 font-bold text-base mb-4">
                {formData.isActive
                  ? 'Warning: Deactivating this user is irreversible and will permanently disable their account.'
                  : 'This user is already deactivated.'}
              </Text>
              {formData.isActive ? (
                <Button
                  title="Deactivate User"
                  onPress={showDeleteConfirmation}
                  icon="trash"
                  iconSize={20}
                  style={{ marginTop: 10 }}
                  size="small"
                  variant="danger"
                />
              ) : (
                <Button
                  title="Reactivate User"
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

      <DeleteConfirmationModal
        visible={modalVisible}
        title="Confirm Deactivation"
        message="Are you sure you want to deactivate this user? This action is irreversible."
        confirmLabel="Deactivate"
        onCancel={() => setModalVisible(false)}
        onConfirm={confirmDelete}
      />
    </SafeAreaView>
  );
};

export default EditUserProfile;
