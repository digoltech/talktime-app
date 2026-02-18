import { useColorScheme } from 'nativewind';
import Toast from 'react-native-toast-message';
import { FontAwesome } from '@expo/vector-icons';
import { useState, useEffect, useRef } from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ScrollView, Pressable, View, Text, Modal, ActivityIndicator, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/InputField';
import { CustomerFormData, CustomerRole, CustomerDetails } from '@/types/customer.types';

export default function EditCustomer() {
  const [customer, setCustomer] = useState<CustomerDetails | null>(null);
  const [formData, setFormData] = useState<CustomerFormData>({
    address: '',
    city: '',
    country: '',
    district: '',
    email: '',
    name: '',
    phoneNumber: '',
    pinCode: '',
    role: CustomerRole.CUSTOMER,
    state: '',
    aadharCardNumber: '',
    panCardNumber: '',
    aadharCardImageUris: [],
    panCardImageUris: [],
  });
  const [errors, setErrors] = useState<Partial<Record<keyof CustomerFormData, string>>>({});
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { accessToken } = useAuth();

  const nameRef = useRef<TextInput>(null);
  const phoneNumberRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const addressRef = useRef<TextInput>(null);
  const pinCodeRef = useRef<TextInput>(null);
  const districtRef = useRef<TextInput>(null);
  const cityRef = useRef<TextInput>(null);
  const stateRef = useRef<TextInput>(null);
  const countryRef = useRef<TextInput>(null);

  useEffect(() => {
    const fetchCustomer = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/customers/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const customerData = response.data.customer;
        setCustomer(customerData);
        setFormData({
          address: customerData.address || '',
          city: customerData.city || '',
          country: customerData.country || '',
          district: customerData.district || '',
          email: customerData.email || '',
          name: customerData.name || '',
          phoneNumber: customerData.phoneNumber || '',
          pinCode: customerData.pinCode || '',
          role: customerData.role || CustomerRole.CUSTOMER,
          state: customerData.state || '',
          aadharCardNumber: customerData.aadharCardNumber || '',
          panCardNumber: customerData.panCardNumber || '',
          aadharCardImageUris: [],
          panCardImageUris: [],
        });
      } catch (error: any) {
        Toast.show({
          text1: 'Error',
          text2: error.response?.data?.message || 'Failed to load customer details',
          type: 'error',
        });
        if (error.response?.status === 401) {
          router.push('/auth/login');
        } else {
          router.push('/(tabs)/sales/customers');
        }
      } finally {
        setLoading(false);
      }
    };

    if (accessToken && id) {
      fetchCustomer();
    }
  }, [accessToken, id]);

  const handleInputChange = (key: keyof CustomerFormData, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    setErrors(prev => ({ ...prev, [key]: '' }));
  };
  const validateForm = () => {
    const newErrors: Partial<Record<keyof CustomerFormData, string>> = {};
    if (!formData.name) newErrors.name = 'Name is required';
    if (!formData.phoneNumber) newErrors.phoneNumber = 'Phone number is required';
    if (!formData.pinCode) newErrors.pinCode = 'Pin code is required';
    if (!formData.city) newErrors.city = 'City is required';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      Toast.show({ text1: 'Validation Error', text2: 'Please fill in all required fields', type: 'error' });
      return;
    }
    try {
      setLoading(true);
      const payload = { ...formData, role: formData.role || CustomerRole.CUSTOMER };
      const response = await api.patch(`/customers/${id}`, payload, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      Toast.show({
        text1: 'Customer Updated',
        text2: response.data.message || 'Customer updated successfully',
        type: 'success',
      });
      router.push(`/(tabs)/sales/customers/CustomerProfile?id=${id}`);
    } catch (error: any) {
      Toast.show({
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to update customer',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/customers/${id}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      Toast.show({ text1: 'Customer Deleted', text2: 'Customer deleted successfully', type: 'success' });
      router.push('/(tabs)/sales/customers');
    } catch (error: any) {
      Toast.show({
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to delete customer',
        type: 'error',
      });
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
        <ActivityIndicator size="large" color="#8b5cf6" />
        <Text className="text-gray-600 dark:text-gray-300 mt-4 text-lg font-medium">Loading customer profile...</Text>
      </SafeAreaView>
    );
  }

  if (!customer) {
    return null;
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <View className="pt-6 pb-6">
          <View className="flex-row items-center justify-between mb-3 px-6 pt-12">
            <Pressable
              onPress={() => router.back()}
              className="w-10 h-10 rounded-full bg-white dark:bg-gray-800 items-center justify-center shadow-md"
            >
              <FontAwesome name="arrow-left" size={18} color={isDark ? '#D1D5DB' : '#4B5563'} />
            </Pressable>
            <View className="flex-1 items-center">
              <Text className="text-3xl font-extrabold text-gray-900 dark:text-white">
                Edit {customer.name || 'Customer Profile'}
              </Text>
              <Text className="text-gray-500 dark:text-gray-400 text-sm mt-1">Edit Customer details</Text>
            </View>
            <Pressable
              onPress={showDeleteConfirmation}
              className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900 items-center justify-center shadow-md"
            >
              <FontAwesome name="trash" size={18} color={isDark ? '#FCA5A5' : '#DC2626'} />
            </Pressable>
          </View>
        </View>
        <View className="bg-white dark:bg-gray-900 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 mx-6">
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5">Basic Information</Text>
          <InputField
            placeholder="Full Name"
            value={formData.name}
            onChangeText={value => handleInputChange('name', value)}
            required
            ref={nameRef}
          />
          {errors.name && <Text className="text-red-500 mb-2">{errors.name}</Text>}
          <InputField
            placeholder="Email Address"
            value={formData.email}
            onChangeText={value => handleInputChange('email', value)}
            keyboardType="email-address"
            required
            ref={emailRef}
          />
          {errors.email && <Text className="text-red-500 mb-2">{errors.email}</Text>}
          <InputField
            placeholder="Phone Number"
            value={formData.phoneNumber}
            onChangeText={value => handleInputChange('phoneNumber', value)}
            keyboardType="phone-pad"
            required
            ref={phoneNumberRef}
          />
          {errors.phoneNumber && <Text className="text-red-500 mb-2">{errors.phoneNumber}</Text>}
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5 mt-8">Role</Text>
          <View className="flex-row space-x-4 mb-6">
            {[CustomerRole.CUSTOMER, CustomerRole.DEALER].map(role => (
              <Pressable
                key={role}
                className={`flex-1 p-4 border-2 rounded-xl mx-3 ${
                  formData.role === role
                    ? 'bg-primary border-primary'
                    : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700'
                }`}
                onPress={() => handleInputChange('role', role)}
              >
                <Text
                  className={`text-center font-semibold ${
                    formData.role === role ? 'text-white' : 'text-gray-700 dark:text-gray-300'
                  }`}
                >
                  {role}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-5 mt-8">Address Information</Text>
          <InputField
            placeholder="Street Address"
            value={formData.address}
            onChangeText={value => handleInputChange('address', value)}
            ref={addressRef}
          />
          {errors.address && <Text className="text-red-500 mb-2">{errors.address}</Text>}
          <View className="flex-row">
            <View className="flex-1">
              <InputField
                placeholder="City"
                value={formData.city}
                onChangeText={value => handleInputChange('city', value)}
                ref={cityRef}
                required
              />
              {errors.city && <Text className="text-red-500 mb-2">{errors.city}</Text>}
            </View>
            <View className="flex-1 mx-3">
              <InputField
                placeholder="District"
                value={formData.district}
                onChangeText={value => handleInputChange('district', value)}
                ref={districtRef}
              />
              {errors.district && <Text className="text-red-500 mb-2">{errors.district}</Text>}
            </View>
          </View>
          <View className="flex-row">
            <View className="flex-1">
              <InputField
                placeholder="State"
                value={formData.state}
                onChangeText={value => handleInputChange('state', value)}
                ref={stateRef}
              />
              {errors.state && <Text className="text-red-500 mb-2">{errors.state}</Text>}
            </View>
            <View className="flex-1 mx-3">
              <InputField
                placeholder="Country"
                value={formData.country}
                onChangeText={value => handleInputChange('country', value)}
                ref={countryRef}
              />
              {errors.country && <Text className="text-red-500 mb-2">{errors.country}</Text>}
            </View>
          </View>
          <InputField
            placeholder="Pin Code"
            value={formData.pinCode}
            onChangeText={value => handleInputChange('pinCode', value)}
            keyboardType="numeric"
            ref={pinCodeRef}
            required
            maxLength={6}
          />
          {errors.pinCode && <Text className="text-red-500 mb-2">{errors.pinCode}</Text>}
          <Button
            title="Update Customer"
            onPress={handleSubmit}
            icon="check"
            size="small"
            variant="success"
            style={{ marginTop: 10 }}
          />
          <View className="mb-8 mt-8">
            <Text className="text-xl font-semibold text-gray-900 dark:text-white mb-3">Danger Zone</Text>
            <View className="py-4 px-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-gray-800 rounded-xl">
              <Text className="text-red-700 dark:text-red-400 font-bold text-base mb-4">
                Warning: Deleting this customer is irreversible and will permanently remove their data.
              </Text>
              <Button
                title="Delete Customer"
                onPress={showDeleteConfirmation}
                icon="trash"
                size="small"
                variant="danger"
                style={{ marginTop: 10 }}
              />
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
            <Text className="text-2xl font-bold text-gray-900 dark:text-white mb-4 text-center">Confirm Deletion</Text>
            <Text className="text-gray-600 dark:text-gray-400 mb-6 text-center">
              Are you sure you want to delete this customer? This action is irreversible.
            </Text>
            <View className="flex-row justify-between">
              <Pressable
                className="flex-1 mr-2 bg-gray-200 dark:bg-gray-700 rounded-xl p-3 shadow-sm"
                onPress={() => setModalVisible(false)}
              >
                <Text className="text-center text-gray-900 dark:text-gray-200 font-semibold">Cancel</Text>
              </Pressable>
              <Pressable className="flex-1 ml-2 bg-red-600 rounded-xl p-3 shadow-sm" onPress={confirmDelete}>
                <Text className="text-center text-white font-semibold">Delete</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <Toast />
    </SafeAreaView>
  );
}
