import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useState, useCallback } from 'react';
import Toast from 'react-native-toast-message';
import { View, Text, TextInput, TouchableOpacity, StatusBar, ScrollView, Image, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import api from '@/api/api';
import { set } from '@/lib/storage';
import { Button } from '@/components/ui/Button';
import { signupSchema } from '@/validation/AuthValidation';
import { StoreSelector } from '@/components/common/StoreSelector';

interface SignupForm {
  name: string;
  email: string;
  storeId: string;
  password: string;
  phoneNumber: string;
  confirmPassword: string;
  role: 'EMPLOYEE' | 'ADMIN';
}

const Signup = () => {
  const [form, setForm] = useState<SignupForm>({
    confirmPassword: '',
    email: '',
    name: '',
    password: '',
    phoneNumber: '',
    role: 'EMPLOYEE',
    storeId: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const imgSrc = isDark ? require('@/assets/images/dark-logo.png') : require('@/assets/images/light-logo.png');

  const handleChange = useCallback((field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  }, []);

  const handleSelectStore = (storeId: string) => {
    setForm(prev => ({ ...prev, storeId }));
  };

  const handleSignup = async () => {
    try {
      if (form.password !== form.confirmPassword) {
        Toast.show({
          text1: 'Password Mismatch',
          text2: 'Passwords do not match.',
          type: 'error',
        });
        return;
      }

      signupSchema.parse(form);
      setLoading(true);
      await api.post('/auth/signup', {
        email: form.email,
        name: form.name,
        password: form.password,
        phoneNumber: form.phoneNumber,
        role: form.role,
        storeId: Number(form.storeId),
      });

      set('signupEmail', form.email);
      Toast.show({
        text1: 'Signup Successful',
        text2: 'OTP sent to your email.',
        type: 'success',
      });

      router.push('/auth/verify-signup-otp');
    } catch (error: any) {
      if (error.name === 'ZodError') {
        Toast.show({
          text1: 'Validation Error',
          text2: error.errors[0].message,
          type: 'error',
        });
      } else if (error.response?.status === 400) {
        Toast.show({ text1: 'Invalid Input', text2: 'Check your data.', type: 'error' });
      } else if (error.response?.status === 409) {
        Toast.show({ text1: 'Already Registered', text2: 'Email or phone already in use.', type: 'error' });
      } else {
        Toast.show({ text1: 'Signup Failed', text2: error.message || 'Try again later.', type: 'error' });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View className="flex-1 rounded-t-3xl px-6 py-8 bg-white dark:bg-gray-900 shadow-lg border border-gray-100 dark:border-gray-800">
          <View className="flex-row justify-center mb-2">
            <Image source={imgSrc} style={{ height: 180, width: 220 }} resizeMode="contain" />
          </View>

          <Text className="text-3xl font-extrabold text-gray-900 dark:text-white mb-2">Create New Account</Text>
          <View className="flex-row mb-6">
            <Text className="text-gray-600 dark:text-gray-300">Already have an account? </Text>
            <TouchableOpacity onPress={() => router.push('/auth/login')}>
              <Text className="text-primary font-bold underline underline-offset-2">Log In</Text>
            </TouchableOpacity>
          </View>

          {['name', 'email', 'phoneNumber', 'password', 'confirmPassword'].map((field, index) => (
            <View key={index} className="mb-4 relative">
              <View className="flex-row items-center border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-4 bg-gray-50 dark:bg-gray-800">
                <TextInput
                  placeholder={
                    field === 'name'
                      ? 'Full Name'
                      : field === 'email'
                      ? 'Email Address'
                      : field === 'phoneNumber'
                      ? 'Phone Number'
                      : field === 'password'
                      ? 'Password'
                      : 'Confirm Password'
                  }
                  value={form[field as keyof SignupForm]}
                  onChangeText={val => handleChange(field, val)}
                  keyboardType={field === 'phoneNumber' ? 'phone-pad' : field === 'email' ? 'email-address' : 'default'}
                  secureTextEntry={['password', 'confirmPassword'].includes(field) && !showPassword}
                  className="flex-1 text-gray-900 dark:text-white text-base"
                  placeholderTextColor="#9CA3AF"
                />
                {['password', 'confirmPassword'].includes(field) && (
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} className="absolute right-4">
                    <Ionicons name={showPassword ? 'eye-outline' : 'eye-off-outline'} size={20} color="#9CA3AF" />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))}

          <View className="mb-6">
            <Text className="text-gray-900 dark:text-white text-base mb-2 font-semibold">Select Store</Text>
            <StoreSelector selectedStoreId={form.storeId} onSelectStore={handleSelectStore} />
          </View>

          <Button
            onPress={handleSignup}
            title="Sign Up"
            variant="primary"
            size="medium"
            loading={loading}
            style={{ marginBottom: 16 }}
          />

          <TouchableOpacity onPress={() => router.push('/auth/login')} className="mt-4">
            <Text className="text-center text-primary text-sm font-medium">Back to Login</Text>
          </TouchableOpacity>

          <Text className="text-gray-600 dark:text-gray-300 text-center text-sm mt-4 mb-10">
            By clicking "Sign Up" you agree to Talktime's Terms of Use and Privacy Policy.
          </Text>
        </View>
      </ScrollView>
      <Toast />
    </SafeAreaView>
  );
};

export default Signup;
