import { useState, useRef } from 'react';
import { FontAwesome } from '@expo/vector-icons';
import { Modal, ScrollView, View, Text, Pressable, type TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { notifyError, notifySuccess } from '@/lib/toast';
import api from '@/services/sales.service';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { InputField } from '@/components/ui/InputField';
import { CustomerFormData, CustomerRole, PreferredPaymentMethod } from '@/types/customer.types';

interface AddCustomerModalProps {
  isDark: boolean;
  visible: boolean;
  onClose: () => void;
  onCustomerAdded: (customerId: string) => void;
}

const preferredPaymentMethods: PreferredPaymentMethod[] = [
  'CREDIT_CARD',
  'DEBIT_CARD',
  'UPI',
  'CASH',
  'NET_BANKING',
  'EMI',
  'OTHER',
];

export const AddCustomerModal: React.FC<AddCustomerModalProps> = ({ isDark, onClose, onCustomerAdded, visible }) => {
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
    preferredPaymentMethod: undefined,
    preferredPaymentBank: '',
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
    setErrors(prev => ({ ...prev, [key]: '' }));
  };

  const validateForm = () => {
    const newErrors: Partial<Record<keyof CustomerFormData, string>> = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.phoneNumber.match(/^\d{10}$/)) newErrors.phoneNumber = 'Phone number must be a 10-digit number';
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email';
    if (!formData.city.trim()) newErrors.city = 'City is required';
    if (!formData.pinCode.match(/^\d{6}$/)) newErrors.pinCode = 'Pin code must be a 6-digit number';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      notifyError('Please fill in all required fields correctly.', { title: 'Validation Error' });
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
        preferredPaymentBank: formData.preferredPaymentBank || undefined,
        preferredPaymentMethod: formData.preferredPaymentMethod || undefined,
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
        preferredPaymentMethod: undefined,
        preferredPaymentBank: '',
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

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }} keyboardShouldPersistTaps="handled">
          <View className="pt-4 pb-4">
            <View className="flex-row items-center justify-between mb-3">
              <Pressable
                onPress={() => {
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
                    preferredPaymentMethod: undefined,
                    preferredPaymentBank: '',
                    state: '',
                    aadharCardNumber: '',
                    panCardNumber: '',
                    aadharCardImageUris: [],
                    panCardImageUris: [],
                  });
                  setErrors({});
                  if (typeof onClose === 'function') onClose();
                }}
                className="w-10 h-10 rounded-full bg-white dark:bg-gray-800 items-center justify-center shadow-md"
              >
                <FontAwesome name="close" size={16} color={isDark ? '#D1D5DB' : '#4B5563'} />
              </Pressable>
            </View>

            <View className="items-center">
              <Text className="text-2xl font-bold text-gray-900 dark:text-white mb-1">Add Customer</Text>
              <Text className="text-base font-medium text-gray-600 dark:text-gray-400 mb-6">
                Enter the details of the customer
              </Text>
            </View>
          </View>

          <View className="mb-6">
            <View className="bg-white dark:bg-gray-900 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 p-6">
              <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Basic Information</Text>

              <InputField
                placeholder="Full Name"
                value={formData.name}
                onChangeText={value => handleInputChange('name', value)}
                required
                ref={nameRef}
              />
              {errors.name && <Text className="text-red-500 text-xs mt-1">{errors.name}</Text>}

              <InputField
                placeholder="Email Address"
                value={formData.email}
                onChangeText={value => handleInputChange('email', value)}
                keyboardType="email-address"
                ref={emailRef}
                className="mt-4"
              />
              {errors.email && <Text className="text-red-500 text-xs mt-1">{errors.email}</Text>}

              <InputField
                placeholder="Phone Number"
                value={formData.phoneNumber}
                onChangeText={value => handleInputChange('phoneNumber', value)}
                keyboardType="phone-pad"
                required
                ref={phoneNumberRef}
                className="mt-4"
              />
              {errors.phoneNumber && <Text className="text-red-500 text-xs mt-1">{errors.phoneNumber}</Text>}

              <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4 mt-6">Role</Text>
              <View className="flex-row gap-4 space-x-4 mb-5">
                {[CustomerRole.CUSTOMER, CustomerRole.DEALER].map(role => (
                  <Pressable
                    key={role}
                    className={`flex-1 p-3 border-2 rounded-xl ${
                      formData.role === role
                        ? 'bg-blue-100 dark:bg-blue-900 border-blue-500 dark:border-blue-700'
                        : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700'
                    }`}
                    onPress={() => handleInputChange('role', role)}
                  >
                    <Text
                      className={`text-center font-medium ${
                        formData.role === role ? 'text-blue-800 dark:text-blue-200' : 'text-gray-700 dark:text-gray-300'
                      }`}
                    >
                      {role}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4 mt-2">
                Preferred Payment Method (Optional)
              </Text>
              <View className="flex-row flex-wrap gap-2 mb-5">
                {preferredPaymentMethods.map(method => (
                  <Pressable
                    key={method}
                    className={`px-3 py-2 border rounded-xl mb-2 mr-2 ${
                      formData.preferredPaymentMethod === method
                        ? 'bg-blue-100 dark:bg-blue-900 border-blue-500 dark:border-blue-700'
                        : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700'
                    }`}
                    onPress={() => handleInputChange('preferredPaymentMethod', method)}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        formData.preferredPaymentMethod === method
                          ? 'text-blue-800 dark:text-blue-200'
                          : 'text-gray-700 dark:text-gray-300'
                      }`}
                    >
                      {method}
                    </Text>
                  </Pressable>
                ))}
                {!!formData.preferredPaymentMethod && (
                  <Pressable
                    className="px-3 py-2 border rounded-xl mb-2 bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-600"
                    onPress={() => handleInputChange('preferredPaymentMethod', '')}
                  >
                    <Text className="text-xs font-semibold text-gray-700 dark:text-gray-300">Clear</Text>
                  </Pressable>
                )}
              </View>

              {['CREDIT_CARD', 'DEBIT_CARD', 'NET_BANKING'].includes(formData.preferredPaymentMethod || '') && (
                <InputField
                  placeholder="Preferred Bank Name (Optional)"
                  value={formData.preferredPaymentBank || ''}
                  onChangeText={value => handleInputChange('preferredPaymentBank', value)}
                  className="mt-2"
                />
              )}

              <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-4 mt-6">Address Information</Text>
              <InputField
                placeholder="Street Address"
                value={formData.address}
                onChangeText={value => handleInputChange('address', value)}
                ref={addressRef}
              />

              <View className="flex-row mt-4">
                <View className="flex-1">
                  <InputField
                    placeholder="City"
                    value={formData.city}
                    onChangeText={value => handleInputChange('city', value)}
                    ref={cityRef}
                    required
                  />
                  {errors.city && <Text className="text-red-500 text-xs mt-1">{errors.city}</Text>}
                </View>
                <View className="flex-1 ml-3">
                  <InputField
                    placeholder="District"
                    value={formData.district}
                    onChangeText={value => handleInputChange('district', value)}
                    ref={districtRef}
                  />
                </View>
              </View>

              <View className="flex-row mt-4">
                <View className="flex-1">
                  <InputField
                    placeholder="State"
                    value={formData.state}
                    onChangeText={value => handleInputChange('state', value)}
                    ref={stateRef}
                  />
                </View>
                <View className="flex-1 ml-3">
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
                className="mt-4"
              />
              {errors.pinCode && <Text className="text-red-500 text-xs mt-1">{errors.pinCode}</Text>}

              <Button
                title="Add Customer"
                variant="primary"
                size="small"
                onPress={handleSubmit}
                loading={loading}
                disabled={loading}
                icon="plus"
                style={{ marginTop: 24 }}
              />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};
