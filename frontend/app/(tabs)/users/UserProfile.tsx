import { useColorScheme } from 'nativewind';
import Toast from 'react-native-toast-message';
import React, { useEffect, useState } from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, Text, Pressable, ScrollView, ActivityIndicator } from 'react-native';

import type { UserForm } from '@/types/user.types';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';

const UserProfile = () => {
  const { accessToken } = useAuth();
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState<UserForm>({
    address: '',
    city: '',
    dateOfBirth: '',
    email: '',
    isActive: true,
    name: '',
    phoneNumber: '',
    pinCode: '',
    profilePicture: '',
    aadharImage: [],
    aadharNumber: '',
    panCardImage: '',
    panCardNumber: '',
    role: 'EMPLOYEE',
    state: '',
    storeId: null,
    storeName: '',
  });

  useEffect(() => {
    const fetchUser = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/users/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const user = response.data.user;
        setUserData({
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

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950 items-center justify-center">
        <View className="items-center">
          <ActivityIndicator size="large" color={isDark ? '#34D399' : '#10B981'} />
          <Text className="text-gray-600 dark:text-gray-300 mt-4 text-lg font-medium">Loading user profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} className="px-5" showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View className="pt-6 pb-4 bg-white dark:bg-gray-900 shadow-md">
          <View className="flex-row items-center justify-between px-4">
            <Pressable
              onPress={() => router.back()}
              className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-800 items-center justify-center shadow-sm"
            >
              <FontAwesome name="arrow-left" size={20} color={isDark ? '#D1D5DB' : '#4B5563'} />
            </Pressable>
            <View className="flex-1 items-center">
              <Text className="text-3xl font-extrabold text-gray-900 dark:text-white">
                {userData.name || 'User Profile'}
              </Text>
              <Text className="text-gray-500 dark:text-gray-400 text-sm mt-1">View team member details</Text>
            </View>
            <View className="w-12 h-12" /> {/* Placeholder for alignment */}
          </View>
        </View>

        {/* Status and ID */}
        <View className="flex-row items-center justify-between px-4 mt-4 mb-6">
          <Text className="text-lg font-semibold text-gray-900 dark:text-white">User ID: {id}</Text>
          <View
            className={`flex-row items-center px-3 py-1 rounded-full ${
              userData.isActive ? 'bg-green-100 dark:bg-green-900/30' : 'bg-red-100 dark:bg-red-900/30'
            }`}
          >
            <View className={`w-2 h-2 rounded-full mr-2 ${userData.isActive ? 'bg-green-500' : 'bg-red-500'}`} />
            <Text
              className={`text-sm font-medium ${
                userData.isActive ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'
              }`}
            >
              {userData.isActive ? 'Active' : 'Inactive'}
            </Text>
          </View>
        </View>

        {/* User Information Card */}
        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 mx-2 mb-6">
          <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4">Basic Information</Text>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Full Name</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{userData.name}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Email Address</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{userData.email}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Phone Number</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{userData.phoneNumber}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Date of Birth</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
              {userData.dateOfBirth || 'Not provided'}
            </Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Profile Picture</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
              {userData.profilePicture || 'Not provided'}
            </Text>
          </View>
        </View>

        {/* Role & Assignment Card */}
        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 mx-2 mb-6">
          <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4">Role & Assignment</Text>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Role</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{userData.role}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Store Assignment</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
              {userData.storeId ? `ID: ${userData.storeId} ${userData.storeName}` : 'Not assigned'}
            </Text>
          </View>
        </View>

        {/* Aadhar & PAN Card Information Card */}
        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 mx-2 mb-6">
          <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4">Aadhar & PAN Card Information</Text>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Aadhar Number</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
              {userData.aadharNumber || 'Not provided'}
            </Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Aadhar Images</Text>
            {userData.aadharImage && userData.aadharImage.length > 0 ? (
              userData.aadharImage?.map((image, index) => (
                <Text key={index} className="text-base text-blue-600 dark:text-blue-400 mt-1">
                  {image}
                </Text>
              ))
            ) : (
              <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">Not provided</Text>
            )}
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">PAN Card Number</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
              {userData.panCardNumber || 'Not provided'}
            </Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">PAN Card Image</Text>
            <Text className="text-base text-blue-600 dark:text-blue-400 mt-1">
              {userData.panCardImage || 'Not provided'}
            </Text>
          </View>
        </View>

        {/* Address Information Card */}
        <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 mx-2 mb-8">
          <Text className="text-xl font-bold text-gray-900 dark:text-white mb-4">Address Information</Text>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Street Address</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
              {userData.address || 'Not provided'}
            </Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">City</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{userData.city || 'Not provided'}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">State</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">{userData.state || 'Not provided'}</Text>
          </View>
          <View className="mb-4">
            <Text className="text-sm font-medium text-gray-500 dark:text-gray-400">Pin Code</Text>
            <Text className="text-base text-gray-900 dark:text-gray-200 mt-1">
              {userData.pinCode || 'Not provided'}
            </Text>
          </View>
        </View>

        {/* Edit Button */}
        <Button
          title="Edit User"
          onPress={() => router.push(`/(tabs)/users/EditUserProfile?id=${id}`)}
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

export default UserProfile;
