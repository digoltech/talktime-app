import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { View, Text, TextInput, TouchableOpacity, StatusBar, Image, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import api from '@/api/api';
import { get, remove } from '@/lib/storage';
import { Button } from '@/components/ui/Button';
import { resetNewPasswordSchema } from '@/validation/AuthValidation';

const ResetNewPassword = () => {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const imgSrc = isDark ? require('@/assets/images/dark-logo.png') : require('@/assets/images/light-logo.png');

  useEffect(() => {
    const fetchValues = async () => {
      const storedEmail = await get('forgotPasswordEmail');
      const storedOtp = await get('forgotPasswordOtp');
      if (storedEmail) setEmail(storedEmail);
      if (storedOtp) setOtp(storedOtp);
    };
    fetchValues();
  }, []);

  const handleResetPassword = async () => {
    try {
      resetNewPasswordSchema.parse({ confirmPassword, email, newPassword, otp });
      setLoading(true);

      await api.post('/auth/reset-password', { email, newPassword, otp });

      Toast.show({
        text1: 'Password Reset',
        text2: 'Your password has been reset successfully.',
        type: 'success',
      });

      await Promise.all([remove('forgotPasswordEmail'), remove('forgotPasswordOtp')]);
      router.push('/auth/login');
    } catch (error: any) {
      console.error('Reset Password Error:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
      });

      if (error.name === 'ZodError') {
        Toast.show({
          text1: 'Validation Error',
          text2: error.errors[0].message,
          type: 'error',
        });
      } else if (error.response?.status === 400) {
        Toast.show({
          text1: 'Invalid Request',
          text2: 'Check the provided email or OTP.',
          type: 'error',
        });
      } else if (error.response?.status === 429) {
        Toast.show({
          text1: 'Too Many Requests',
          text2: 'Please try again later.',
          type: 'error',
        });
      } else {
        Toast.show({
          text1: 'Error',
          text2: error.response?.data?.message || 'Unexpected error occurred.',
          type: 'error',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />
      <View className="flex-1 rounded-t-3xl px-6 py-8 bg-white dark:bg-gray-900 shadow-lg border border-gray-100 dark:border-gray-800">
        {/* Logo */}
        <View className="flex-row justify-center mb-2">
          <Image source={imgSrc} style={{ height: 180, width: 220 }} resizeMode="contain" />
        </View>

        <View className="mb-8">
          <Text className="text-3xl font-extrabold text-gray-900 dark:text-white mb-2">Reset Password</Text>
          <Text className="text-gray-600 dark:text-gray-300 mb-4">Enter your new password to reset it.</Text>
          <Text className="text-gray-600 dark:text-gray-300 mb-4">
            Below is the email associated with your account.
          </Text>

          <View className="flex-row items-center border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-4 bg-gray-50 dark:bg-gray-800">
            <Ionicons name="mail-outline" size={20} color="#6B7280" />
            <Text className="text-gray-900 dark:text-white text-base ml-3">{email}</Text>
          </View>
        </View>

        <View className="mb-4">
          <View className="flex-row items-center border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-4 bg-gray-50 dark:bg-gray-800">
            <Ionicons name="lock-closed-outline" size={20} color="#6B7280" />
            <TextInput
              className="flex-1 text-gray-900 dark:text-white text-base ml-3"
              placeholder="New Password"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry={!showPassword}
              placeholderTextColor="#9CA3AF"
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Ionicons name={showPassword ? 'eye-outline' : 'eye-off-outline'} size={20} color="#9CA3AF" />
            </TouchableOpacity>
          </View>
        </View>

        <View className="mb-6">
          <View className="flex-row items-center border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-4 bg-gray-50 dark:bg-gray-800">
            <Ionicons name="shield-checkmark-outline" size={20} color="#6B7280" />
            <TextInput
              className="flex-1 text-gray-900 dark:text-white text-base ml-3"
              placeholder="Confirm New Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showPassword}
              placeholderTextColor="#9CA3AF"
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Ionicons name={showPassword ? 'eye-outline' : 'eye-off-outline'} size={20} color="#9CA3AF" />
            </TouchableOpacity>
          </View>
        </View>

        <Button
          onPress={handleResetPassword}
          title="Reset Password"
          size="medium"
          variant="primary"
          loading={loading}
          disabled={loading}
          style={{ marginBottom: 24 }}
        />

        <TouchableOpacity onPress={() => router.push('/auth/login')}>
          <Text className="text-center text-primary text-sm font-medium">Back to Login</Text>
        </TouchableOpacity>
      </View>
      <Toast />
    </SafeAreaView>
  );
};

export default ResetNewPassword;
