import { useColorScheme } from 'nativewind';
import Toast from 'react-native-toast-message';
import React, { useEffect, useState } from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, Text, Pressable, ScrollView, ActivityIndicator, Modal } from 'react-native';

import type { UserForm } from '@/types/user.types';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/InputField';
import { StoreSelector } from '@/components/common/StoreSelector';

const EditUserProfile = () => {
  const { accessToken } = useAuth();
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState<UserForm>({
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
    storeName: '',
    aadharImage: [],
    aadharNumber: '',
    panCardImage: '',
    panCardNumber: '',
  });
  const [error, setError] = useState('');
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      setLoading(true);
      try {
        const response = await api.get(`/users/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const user = response.data.user;
        setFormData({
          address: user.address || '',
          city: user.city || '',
          dateOfBirth: user.dateOfBirth || '',
          email: user.email || '',
          isActive: user.isActive,
          name: user.name || '',
          phoneNumber: user.phoneNumber || '',
          pinCode: user.pinCode || '',
          profilePicture: user.profilePicture || '',
          role: user.role || 'EMPLOYEE',
          state: user.state || '',
          storeId: user.storeId?.toString() || null,
          storeName: user.store?.name || '',
          aadharNumber: user?.aadharNumber || '',
          aadharImage: user?.aadharCardImage || [],
          panCardImage: user?.panCardImage || '',
          panCardNumber: user?.panNumber || null,
        });
      } catch (err) {
        Toast.show({ text1: 'Error', text2: 'Failed to fetch user', type: 'error' });
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [id, accessToken]);

  const handleChange = (key: string, value: any) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async () => {
    try {
      const response = await api.put(
        `/users/${id}`,
        { ...formData, isActive: true },
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      Toast.show({ text1: 'Success', text2: response.data.message, type: 'success' });
      router.back();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update user');
      Toast.show({ text1: 'Error', text2: err.response?.data?.message, type: 'error' });
    }
  };

  const handleDelete = async () => {
    try {
      const response = await api.delete(`/users/${id}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      Toast.show({ text1: 'Success', text2: response.data.message, type: 'success' });
      router.replace('/(tabs)/users');
    } catch (err: any) {
      Toast.show({ text1: 'Error', text2: err.response?.data?.message || 'Failed to delete user', type: 'error' });
    }
  };

  const handleReactivate = async () => {
    try {
      const response = await api.put(
        `/users/reactivate/${id}`,
        {},
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      Toast.show({ text1: 'Success', text2: 'User reactivated', type: 'success' });
      setFormData(prev => ({ ...prev, isActive: true }));
      router.replace('/(tabs)/users');
    } catch (err: any) {
      Toast.show({ text1: 'Error', text2: err.response?.data?.message || 'Failed to reactivate user', type: 'error' });
    }
  };

  const showDeleteConfirmation = () => setModalVisible(true);
  const confirmDelete = () => {
    setModalVisible(false);
    handleDelete();
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950 items-center justify-center">
        <ActivityIndicator size="large" color="#10B981" />
        <Text className="text-gray-600 dark:text-gray-400 mt-4 text-base">Loading user profile...</Text>
      </SafeAreaView>
    );
  }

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
          <InputField
            placeholder="Profile Picture URL"
            value={formData.profilePicture}
            onChangeText={text => handleChange('profilePicture', text)}
          />
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5 mt-8">Role & Assignment</Text>
          <View className="flex-column gap-4 mb-6">
            {['EMPLOYEE', 'ADMIN', 'STORE_MANAGER'].map(role => (
              <Pressable
                key={role}
                onPress={() => handleChange('role', role)}
                className={`flex-1 py-3 rounded-xl items-center justify-center border ${
                  formData.role === role
                    ? 'bg-primary/20 border-primary'
                    : 'bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700'
                }`}
              >
                <Text
                  className={`font-medium ${
                    formData.role === role ? 'text-white' : 'text-gray-700 dark:text-gray-300'
                  }`}
                >
                  {role.replace('_', ' ')}
                </Text>
              </Pressable>
            ))}
          </View>
          // aadhar and pan card details
          <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4 mt-6">Aadhar & PAN Details</Text>
          <InputField
            placeholder="Aadhar Number"
            value={formData.aadharNumber}
            onChangeText={text => handleChange('aadharNumber', text)}
          />
          <InputField
            placeholder="Aadhar Image URL"
            value={(formData.aadharImage || []).join(', ')}
            onChangeText={text =>
              handleChange(
                'aadharImage',
                text.split(',').map(t => t.trim()),
              )
            }
          />
          <InputField
            placeholder="PAN Card Number"
            value={formData.panCardNumber || ''}
            onChangeText={text => handleChange('panCardNumber', text)}
          />
          <InputField
            placeholder="PAN Card Image URL"
            value={formData.panCardImage}
            onChangeText={text => handleChange('panCardImage', text)}
          />
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5 mt-8">
            Current Store Assignment
          </Text>
          <Text className="text-gray-600 dark:text-gray-400 mb-2">
            Current Store {formData.storeId ? `ID: ${formData.storeId} ${formData.storeName}` : 'Not assigned'}
          </Text>
          <Text className="text-gray-600 dark:text-gray-400 mt-6 mb-2">Change Store</Text>
          <StoreSelector
            onSelectStore={storeId => handleChange('storeId', storeId)}
            selectedStoreId={formData.storeId || undefined}
          />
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

      <Modal
        animationType="fade"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View className="flex-1 justify-center items-center bg-black/50">
          <View className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-11/12 max-w-md">
            <Text className="text-2xl font-bold text-gray-900 dark:text-white mb-4 text-center">
              Confirm Deactivation
            </Text>
            <Text className="text-gray-600 dark:text-gray-400 mb-6 text-center">
              Are you sure you want to deactivate this user? This action is irreversible.
            </Text>
            <View className="flex-row justify-between">
              <Pressable
                className="flex-1 mr-2 bg-gray-200 dark:bg-gray-700 rounded-xl p-3 shadow-sm"
                onPress={() => setModalVisible(false)}
              >
                <Text className="text-center text-gray-900 dark:text-gray-200 font-semibold">Cancel</Text>
              </Pressable>
              <Pressable className="flex-1 ml-2 bg-red-600 rounded-xl p-3 shadow-sm" onPress={confirmDelete}>
                <Text className="text-center text-white font-semibold">Deactivate</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Toast />
    </SafeAreaView>
  );
};

export default EditUserProfile;
