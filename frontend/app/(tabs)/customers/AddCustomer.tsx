import { router } from 'expo-router';
import { useState, useRef } from 'react';
import { FontAwesome } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, View, Text, TextInput, Pressable, Image } from 'react-native';

import api from '@/services/sales.service';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/InputField';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';
import { CustomerFormData, CustomerRole } from '@/types/customer.types';
import { formatUploadProgress, uploadFileToSupabaseStorage } from '@/lib/supabaseStorage';

interface AddCustomerProps {
  isDark: boolean;
  visible: boolean;
  onClose: () => void;
  onCustomerAdded: (customerId: string) => void;
}

const AddCustomer: React.FC<AddCustomerProps> = ({ isDark, onClose, onCustomerAdded }) => {
  const [formData, setFormData] = useState<CustomerFormData>({
    aadharCardImageUris: [],
    aadharCardNumber: '',
    address: '',
    city: '',
    country: '',
    district: '',
    email: '',
    name: '',
    panCardImageUris: [],
    panCardNumber: '',
    phoneNumber: '',
    pinCode: '',
    role: CustomerRole.CUSTOMER,
    state: '',
  });

  const [errors, setErrors] = useState<Partial<Record<keyof CustomerFormData, string>>>({});
  const [loading, setLoading] = useState(false);
  const [uploadingKind, setUploadingKind] = useState<'aadhar' | 'pan' | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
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
    setErrors(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const validateForm = () => {
    const newErrors: Partial<Record<keyof CustomerFormData, string>> = {};
    const trimmedPhone = formData.phoneNumber.trim();
    const trimmedPin = formData.pinCode.trim();
    const trimmedEmail = formData.email.trim();
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!/^\d{10}$/.test(trimmedPhone)) newErrors.phoneNumber = 'Phone number must be 10 digits';
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) newErrors.email = 'Invalid email address';
    if (!formData.city.trim()) newErrors.city = 'City is required';
    if (!/^\d{6}$/.test(trimmedPin)) newErrors.pinCode = 'Pin code must be 6 digits';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // ---------- Image helpers ----------
  const pickImage = async (kind: 'aadhar' | 'pan') => {
    try {
      setUploadingKind(kind);
      setUploadProgress(0);
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        notifyError('Media library access is required to upload images.', { title: 'Permission needed' });
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        allowsMultipleSelection: false,
        mediaTypes: 'images',
        quality: 0.9,
      });

      if (!result.canceled) {
        const asset = result.assets?.[0];
        if (!asset?.uri) return;
        const uploaded = await uploadFileToSupabaseStorage({
          accessToken,
          bucket: 'customer-identity-documents',
          fileName: asset.fileName,
          fileNamePrefix: kind,
          fileSize: asset.fileSize,
          folder: `customers/${kind}`,
          localUri: asset.uri,
          mimeType: asset.mimeType || 'image/jpeg',
          onProgress: ({ progress }) => setUploadProgress(progress),
        });

        setFormData(prev => {
          const key = kind === 'aadhar' ? 'aadharCardImageUris' : 'panCardImageUris';
          const arr = [...prev[key]];
          if (arr.length >= 3) {
            notifyInfo('Limit reached', 'You can add up to 3 photos.');
            return prev;
          }
          arr.push(uploaded.publicUrl);
          return { ...prev, [key]: arr } as CustomerFormData;
        });
        notifySuccess('Document uploaded');
      }
    } catch (error) {
      notifyError(error, { title: 'Failed to upload document' });
    } finally {
      setUploadingKind(null);
      setUploadProgress(null);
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
      notifyError('Please fill in all required fields.', { title: 'Validation Error' });
      return;
    }
    try {
      setLoading(true);

      const payload = {
        aadharCardImageUrl: formData.aadharCardImageUris.length ? formData.aadharCardImageUris : undefined,
        aadharCardNumber: formData.aadharCardNumber?.trim() || undefined,
        address: formData.address.trim() || undefined,
        city: formData.city.trim(),
        country: formData.country.trim() || undefined,
        district: formData.district.trim() || undefined,
        email: formData.email.trim() || undefined,
        name: formData.name.trim(),
        panCardImageUrl: formData.panCardImageUris.length ? formData.panCardImageUris : undefined,
        panCardNumber: formData.panCardNumber?.trim().toUpperCase() || undefined,
        phoneNumber: formData.phoneNumber.trim(),
        pinCode: formData.pinCode.trim(),
        role: formData.role || CustomerRole.CUSTOMER,
        state: formData.state.trim() || undefined,
      };

      const response = await api.post('/customers/add', payload, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      notifySuccess('Customer Added', 'Customer created successfully');

      const createdCustomerId = response.data?.data?.id || response.data?.customer?.id || response.data?.id;
      if (!createdCustomerId) {
        throw new Error('Customer ID missing in response');
      }
      if (typeof onCustomerAdded === 'function') {
        onCustomerAdded(String(createdCustomerId));
      }

      setFormData({
        aadharCardImageUris: [],
        aadharCardNumber: '',
        address: '',
        city: '',
        country: '',
        district: '',
        email: '',
        name: '',
        panCardImageUris: [],
        panCardNumber: '',
        phoneNumber: '',
        pinCode: '',
        role: CustomerRole.CUSTOMER,
        state: '',
      });
      setErrors({});
      if (typeof onClose === 'function') {
        onClose();
      } else if (typeof onCustomerAdded !== 'function') {
        router.back();
      }
    } catch (error: any) {
      const apiMsg = error?.response?.data?.message;
      notifyError(apiMsg || error, {
        fallbackMessage: 'Failed to add customer. Please try again.',
        title: error?.response?.status === 409 ? 'Already Exists' : 'Error',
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
      aadharCardImageUris: [],
      aadharCardNumber: '',
      address: '',
      city: '',
      country: '',
      district: '',
      email: '',
      name: '',
      panCardImageUris: [],
      panCardNumber: '',
      phoneNumber: '',
      pinCode: '',
      role: CustomerRole.CUSTOMER,
      state: '',
    });
    setErrors({});
    if (typeof onClose === 'function') onClose();
  };

  const renderThumbs = (kind: 'aadhar' | 'pan') => {
    const uris = kind === 'aadhar' ? formData.aadharCardImageUris : formData.panCardImageUris;

    if (!uris.length) {
      return (
        <View className="mt-3 rounded-2xl border border-dashed border-gray-300 px-4 py-5 dark:border-gray-700">
          <View className="flex-row items-center">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-gray-100 dark:bg-gray-800">
              <FontAwesome name="image" size={16} color={isDark ? '#9CA3AF' : '#6B7280'} />
            </View>
            <View className="ml-3 flex-1">
              <Text className="text-sm font-medium text-gray-700 dark:text-gray-300">No files uploaded</Text>
              <Text className="text-xs text-gray-500 dark:text-gray-400">Upload up to 3 images</Text>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View className="mt-3 flex-row flex-wrap">
        {uris.map((u, idx) => (
          <View key={`${kind}-${idx}`} className="relative mb-3 mr-3">
            <Image source={{ uri: u }} style={{ borderRadius: 12, height: 74, width: 74 }} />
            <Pressable
              onPress={() => removeImage(kind, idx)}
              className="absolute -right-2 -top-2 h-7 w-7 items-center justify-center rounded-full bg-red-600"
            >
              <FontAwesome name="trash" size={14} color="#fff" />
            </Pressable>
          </View>
        ))}
      </View>
    );
  };

  const renderUploadPanel = (kind: 'aadhar' | 'pan', title: string, helperText: string) => {
    const uris = kind === 'aadhar' ? formData.aadharCardImageUris : formData.panCardImageUris;
    const isUploading = uploadingKind === kind;

    return (
      <View className="mt-4 rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800/50">
        <View className="flex-row items-center justify-between">
          <View className="pr-3">
            <Text className="text-sm font-semibold text-gray-900 dark:text-white">{title}</Text>
            <Text className="mt-1 text-xs text-gray-500 dark:text-gray-400">{helperText}</Text>
          </View>
          <View className="rounded-full bg-white px-3 py-1 dark:bg-gray-900">
            <Text className="text-xs font-semibold text-gray-700 dark:text-gray-300">{uris.length}/3</Text>
          </View>
        </View>

        <View className="mt-3 flex-row">
          <Pressable
            onPress={() => pickImage(kind)}
            disabled={isUploading || uris.length >= 3}
            className={`flex-1 rounded-xl px-4 py-3 ${
              isUploading || uris.length >= 3 ? 'bg-gray-200 dark:bg-gray-700' : 'bg-primary/10 dark:bg-primary/30'
            }`}
          >
            <Text
              className={`text-center text-xs font-semibold ${
                isUploading || uris.length >= 3 ? 'text-gray-500 dark:text-gray-400' : 'text-primary dark:text-white'
              }`}
            >
              {isUploading ? formatUploadProgress(uploadProgress) : uris.length >= 3 ? 'Limit Reached' : 'Upload Photo'}
            </Text>
          </Pressable>
        </View>

        {renderThumbs(kind)}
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
            {Boolean(errors.name) && <Text className="text-red-500 mb-2">{errors.name}</Text>}

            <InputField
              placeholder="Email Address"
              value={formData.email}
              onChangeText={value => handleInputChange('email', value)}
              keyboardType="email-address"
              ref={emailRef}
            />
            {Boolean(errors.email) && <Text className="text-red-500 mb-2">{errors.email}</Text>}

            <InputField
              placeholder="Phone Number"
              value={formData.phoneNumber}
              onChangeText={value => handleInputChange('phoneNumber', value)}
              keyboardType="phone-pad"
              required
              ref={phoneNumberRef}
            />
            {Boolean(errors.phoneNumber) && <Text className="text-red-500 mb-2">{errors.phoneNumber}</Text>}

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
                {Boolean(errors.city) && <Text className="text-red-500 mb-2">{errors.city}</Text>}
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
            {Boolean(errors.pinCode) && <Text className="text-red-500 mb-2">{errors.pinCode}</Text>}

            {/* NEW: Identity Section */}
            <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4 mt-8">Identity (Optional)</Text>

            <InputField
              placeholder="Aadhar Number"
              value={formData.aadharCardNumber}
              onChangeText={value => handleInputChange('aadharCardNumber', value)}
            />

            {renderUploadPanel('aadhar', 'Aadhar Document Images', 'Front/back image or supporting photos')}

            <InputField
              placeholder="PAN Card Number"
              value={formData.panCardNumber}
              onChangeText={value => handleInputChange('panCardNumber', value)}
              className="mt-4"
            />

            {renderUploadPanel('pan', 'PAN Document Images', 'Upload clear PAN card images')}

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
    </SafeAreaView>
  );
};

export default AddCustomer;
