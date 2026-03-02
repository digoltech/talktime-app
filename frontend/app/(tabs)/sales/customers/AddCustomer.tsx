import { useState, useRef } from 'react';
import { FontAwesome } from '@expo/vector-icons';
import { ScrollView, View, Text, TextInput, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { notifyError, notifySuccess } from '@/lib/toast';
import api from '@/services/sales.service';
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

  const handleSubmit = async () => {
    if (!validateForm()) {
      notifyError('Please fill in all required fields.', { title: 'Validation Error' });
      return;
    }
    try {
      setLoading(true);
      const payload = {
        address: formData.address || undefined,
        city: formData.city,
        country: formData.country || undefined,
        district: formData.district || undefined,
        email: formData.email || undefined,
        name: formData.name,
        phoneNumber: formData.phoneNumber,
        pinCode: formData.pinCode,
        role: formData.role || CustomerRole.CUSTOMER,
        state: formData.state || undefined,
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
      onCustomerAdded(String(createdCustomerId));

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
      notifyError('Failed to add customer. Please try again.', { title: 'Error' });
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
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
