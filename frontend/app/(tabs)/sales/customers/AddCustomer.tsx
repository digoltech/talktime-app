import { useState, useRef } from 'react';
import Toast from 'react-native-toast-message';
import { FontAwesome } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { ScrollView, View, Text, TextInput, Pressable, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import api from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/InputField';
import { CustomerFormData, CustomerRole } from '@/types/customer.types';
import { router } from 'expo-router';

interface AddCustomerProps {
  isDark: boolean;
  visible: boolean;
  onClose: () => void;
  onCustomerAdded: (customerId: string) => void;
}

const AddCustomer: React.FC<AddCustomerProps> = ({ isDark, onClose, onCustomerAdded, visible }) => {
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
  const [loading, setLoading] = useState(false);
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

  const handleInputChange = (key: keyof CustomerFormData, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    setErrors(prev => ({ ...prev, [key]: '' as any }));
  };

  const validateForm = () => {
    const newErrors: Partial<Record<keyof CustomerFormData, string>> = {};
    if (!formData.name) newErrors.name = 'Name is required';
    if (!formData.phoneNumber) newErrors.phoneNumber = 'Phone number is required';
    if (!formData.city) newErrors.city = 'City is required';
    if (!formData.pinCode) newErrors.pinCode = 'Pin code is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // ---------- Image helpers ----------
  const pickImage = async (kind: 'aadhar' | 'pan') => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Toast.show({
        position: 'bottom',
        text1: 'Permission needed',
        text2: 'Media library access is required to upload images.',
        type: 'error',
      });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: false, // add one-by-one; repeat to add more
      quality: 0.9,
    });

    if (!result.canceled) {
      const uri = result.assets?.[0]?.uri;
      if (!uri) return;
      setFormData(prev => {
        const key = kind === 'aadhar' ? 'aadharCardImageUris' : 'panCardImageUris';
        const arr = [...prev[key]];
        if (arr.length >= 3) {
          Toast.show({
            position: 'bottom',
            text1: 'Limit reached',
            text2: 'You can add up to 3 photos.',
            type: 'info',
          });
          return prev;
        }
        arr.push(uri);
        return { ...prev, [key]: arr } as CustomerFormData;
      });
    }
  };

  const removeImage = (kind: 'aadhar' | 'pan', index: number) => {
    setFormData(prev => {
      const key = kind === 'aadhar' ? 'aadharCardImageUris' : 'panCardImageUris';
      const arr = [...prev[key]];
      arr.splice(index, 1);
      return { ...prev, [key]: arr } as CustomerFormData;
    });
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      Toast.show({
        position: 'bottom',
        text1: 'Validation Error',
        text2: 'Please fill in all required fields.',
        type: 'error',
      });
      return;
    }
    try {
      setLoading(true);

      // --- Multipart payload (fields + images) ---
      const fd = new FormData();
      fd.append('name', formData.name);
      fd.append('email', formData.email || '');
      fd.append('phoneNumber', formData.phoneNumber);
      fd.append('role', formData.role || CustomerRole.CUSTOMER);
      fd.append('address', formData.address || '');
      fd.append('city', formData.city);
      fd.append('district', formData.district || '');
      fd.append('state', formData.state || '');
      fd.append('country', formData.country || '');
      fd.append('pinCode', formData.pinCode);

      // NEW fields
      fd.append('aadharCardNumber', formData.aadharCardNumber || '');
      fd.append('panCardNumber', formData.panCardNumber || '');

      // Attach images (name keys expected by backend; adjust if needed)
      formData.aadharCardImageUris.forEach((uri, i) => {
        fd.append('aadharCardImages', {
          uri,
          name: `aadhar_${i + 1}.jpg`,
          type: 'image/jpeg',
        } as any);
      });
      formData.panCardImageUris.forEach((uri, i) => {
        fd.append('panCardImages', {
          uri,
          name: `pan_${i + 1}.jpg`,
          type: 'image/jpeg',
        } as any);
      });

      const response = await api.post('/customers/add', fd, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'multipart/form-data',
        },
      });

      Toast.show({
        position: 'bottom',
        text1: 'Customer Added',
        text2: 'Customer created successfully',
        type: 'success',
      });

      onCustomerAdded(response.data.customer.id.toString());

      setFormData({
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
      setErrors({});
      if (typeof onClose === 'function') onClose();
    } catch (error: any) {
      Toast.show({
        position: 'bottom',
        text1: 'Error',
        text2: error.response?.data?.message || 'Failed to add customer. Please try again.',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    // get back to initial state
    // go back on click 
    router.back();
    setFormData({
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
    setErrors({});
    if (typeof onClose === 'function') onClose();
  };

  const renderThumbs = (kind: 'aadhar' | 'pan') => {
    const uris = kind === 'aadhar' ? formData.aadharCardImageUris : formData.panCardImageUris;
    return (
      <View className="flex-row flex-wrap mt-2">
        {uris.map((u, idx) => (
          <View key={`${kind}-${idx}`} className="mr-3 mb-3 relative">
            <Image source={{ uri: u }} style={{ width: 74, height: 74, borderRadius: 12 }} />
            <Pressable
              onPress={() => removeImage(kind, idx)}
              className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-red-600 items-center justify-center"
            >
              <FontAwesome name="trash" size={14} color="#fff" />
            </Pressable>
          </View>
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 6, paddingBottom: 100 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between px-4 py-3">
          <Pressable
            onPress={handleClose}
            className="w-12 h-12 rounded-full bg-white dark:bg-gray-800 items-center justify-center shadow-md"
          >
            <FontAwesome name="arrow-left" size={18} color={isDark ? '#D1D5DB' : '#4B5563'} />
          </Pressable>
          <Text className="text-2xl font-bold text-gray-900 dark:text-white">Add New Customer</Text>
          <View className="w-12 h-12" />
        </View>
        <Text className="text-base font-medium text-gray-600 dark:text-gray-300 text-center mb-6">
          Enter the details of the customer
        </Text>

        <View className="mx-0 mb-6">
          <View className="bg-white dark:bg-gray-900 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 p-6">
            <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Basic Information</Text>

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

            <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4 mt-6">Role</Text>
            <View className="flex-row space-x-6 mb-5">
              {[CustomerRole.CUSTOMER, CustomerRole.DEALER].map(role => (
                <Pressable
                  key={role}
                  className={`flex-1 p-4 border-2 rounded-xl ${
                    formData.role === role
                      ? 'bg-primary border-primary mx-3'
                      : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 ml-3 mr-3'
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

            <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4 mt-6">Address Information</Text>
            <InputField
              placeholder="Street Address"
              value={formData.address}
              onChangeText={value => handleInputChange('address', value)}
              ref={addressRef}
            />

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
              </View>
              <View className="flex-1 mx-3">
                <InputField
                  placeholder="Country"
                  value={formData.country}
                  onChangeText={value => handleInputChange('country', value)}
                  ref={countryRef}
                />
              </View>
            </View>

            <InputField
              placeholder="Pin Code"
              value={formData.pinCode}
              onChangeText={value => handleInputChange('pinCode', value)}
              keyboardType="numeric"
              required
              ref={pinCodeRef}
            />
            {errors.pinCode && <Text className="text-red-500 mb-2">{errors.pinCode}</Text>}

            {/* NEW: Identity Section */}
            <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4 mt-8">Identity (Optional)</Text>

            <InputField
              placeholder="Aadhar Number"
              value={formData.aadharCardNumber}
              onChangeText={value => handleInputChange('aadharCardNumber', value)}
            />

            <View>
              <View className="flex-row items-center justify-between mt-3">
                <Text className="text-sm font-medium text-gray-700 dark:text-gray-300">Aadhar Photos</Text>
                <Pressable
                  onPress={() => pickImage('aadhar')}
                  className="px-3 py-2 rounded-xl bg-gray-100 dark:bg-gray-800"
                >
                  <Text className="text-xs font-semibold text-gray-800 dark:text-gray-200">+ Add Photo</Text>
                </Pressable>
              </View>
              {renderThumbs('aadhar')}
            </View>

            <InputField
              placeholder="PAN Card Number"
              value={formData.panCardNumber}
              onChangeText={value => handleInputChange('panCardNumber', value)}
              className="mt-4"
            />

            <View>
              <View className="flex-row items-center justify-between mt-3">
                <Text className="text-sm font-medium text-gray-700 dark:text-gray-300">PAN Photos</Text>
                <Pressable
                  onPress={() => pickImage('pan')}
                  className="px-3 py-2 rounded-xl bg-gray-100 dark:bg-gray-800"
                >
                  <Text className="text-xs font-semibold text-gray-800 dark:text-gray-200">+ Add Photo</Text>
                </Pressable>
              </View>
              {renderThumbs('pan')}
            </View>

            <Button
              title="Add Customer"
              variant="primary"
              size="small"
              onPress={handleSubmit}
              loading={loading}
              disabled={loading}
              icon="plus"
              style={{ marginTop: 20 }}
            />
          </View>
        </View>
      </ScrollView>
      <Toast />
    </SafeAreaView>
  );
};

export default AddCustomer;
