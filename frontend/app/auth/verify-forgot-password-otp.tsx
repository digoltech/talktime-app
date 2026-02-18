import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StatusBar, Image, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import api from '@/api/api';
import { set, get } from '@/lib/storage';
import { Button } from '@/components/ui/Button';
import { verifyForgotPasswordOtpSchema } from '@/validation/AuthValidation';

const VerifyForgotPasswordOtp = () => {
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const router = useRouter();
  const inputs = useRef<(TextInput | null)[]>([]);
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const imgSrc = isDark ? require('@/assets/images/dark-logo.png') : require('@/assets/images/light-logo.png');

  useEffect(() => {
    const fetchEmail = async () => {
      const storedEmail = await get('forgotPasswordEmail');
      if (storedEmail) setEmail(storedEmail);
    };
    fetchEmail();
  }, []);

  const handleVerify = async () => {
    try {
      setLoading(true);
      const otpCode = otp.join('');
      verifyForgotPasswordOtpSchema.parse({ email, otp: otpCode });

      await api.post('/auth/verify-forgot-password-otp', { email, otp: otpCode });

      Toast.show({
        text1: 'OTP Verified',
        text2: 'You can now reset your password.',
        type: 'success',
      });

      await set('forgotPasswordOtp', otpCode);
      router.push('/auth/reset-new-password');
    } catch (error: any) {
      console.error('OTP Verification Error:', error.response, error);
      if (error.name === 'ZodError') {
        Toast.show({
          text1: 'Validation Error',
          text2: error.errors?.[0]?.message || 'Invalid input.',
          type: 'error',
        });
      } else if (error.response?.status === 400) {
        Toast.show({
          text1: 'Invalid OTP',
          text2: 'Please check the OTP and try again.',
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
          text1: 'Unexpected Error',
          text2: 'Something went wrong. Please try again.',
          type: 'error',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    try {
      setLoading(true);
      await api.post('/auth/resend-forgot-password-otp', { email });
      Toast.show({
        text1: 'OTP Resent',
        text2: 'Check your email again.',
        type: 'success',
      });
      setOtp(['', '', '', '', '', '']);
      inputs.current[0]?.focus();
    } catch (error) {
      console.error('Resend OTP Error:', error);
      Toast.show({
        text1: 'Failed to Resend',
        text2: 'Please try again later.',
        type: 'error',
      });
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

        {/* Heading */}
        <View className="mb-6">
          <Text className="text-3xl font-extrabold text-gray-900 dark:text-white mb-2">OTP Verification</Text>
          <Text className="text-gray-600 dark:text-gray-300 mb-4">We need to verify your email to reset password</Text>
          <Text className="text-gray-600 dark:text-gray-300 mb-4">
            Below is the email associated with your account.
          </Text>

          <View className="flex-row items-center border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-4 bg-gray-50 dark:bg-gray-800">
            <Ionicons name="mail-outline" size={20} color="#6B7280" />
            <Text className="text-gray-900 dark:text-white text-base ml-3">{email}</Text>
          </View>
        </View>

        {/* OTP Inputs */}
        <View className="flex-row justify-between mb-4">
          {otp.map((digit, index) => (
            <TextInput
              key={index}
              ref={ref => {
                inputs.current[index] = ref;
              }}
              className="w-12 h-12 border border-gray-200 dark:border-gray-700 text-center text-lg rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white"
              value={digit}
              onChangeText={text => {
                const updatedOtp = [...otp];
                updatedOtp[index] = text[0] || '';
                setOtp(updatedOtp);
                if (text && index < 5) {
                  inputs.current[index + 1]?.focus();
                }
              }}
              maxLength={1}
              keyboardType="numeric"
              returnKeyType="next"
              blurOnSubmit={false}
            />
          ))}
        </View>

        {/* Verify Button */}
        <Button
          onPress={handleVerify}
          style={{ marginBottom: 16 }}
          title="Verify"
          size="medium"
          variant="primary"
          loading={loading}
          disabled={loading}
        />

        {/* Resend Button */}
        <TouchableOpacity
          className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-3 rounded-xl"
          onPress={handleResendOTP}
        >
          <Text className="text-center text-gray-900 dark:text-white text-lg underline underline-offset-2 ">
            Resend OTP
          </Text>
        </TouchableOpacity>
      </View>
      <Toast />
    </SafeAreaView>
  );
};

export default VerifyForgotPasswordOtp;
