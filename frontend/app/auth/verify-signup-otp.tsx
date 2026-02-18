import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StatusBar, Image, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import api from '@/api/api';
import { get } from '@/lib/storage';
import { Button } from '@/components/ui/Button';

const VerifySignupOtp = () => {
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const inputRefs = useRef<(TextInput | null)[]>([]);
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const imgSrc = isDark ? require('@/assets/images/dark-logo.png') : require('@/assets/images/light-logo.png');

  useEffect(() => {
    const fetchEmail = async () => {
      const storedEmail = await get('signupEmail');
      if (storedEmail) setEmail(storedEmail);
    };
    fetchEmail();
  }, []);

  const handleOtpChange = (text: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = text[0] || '';
    setOtp(newOtp);

    if (text && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleVerify = async () => {
    const otpCode = otp.join('');
    if (otpCode.length !== 6) {
      Toast.show({
        text1: 'Invalid OTP',
        text2: 'Please enter a valid 6-digit OTP.',
        type: 'error',
      });
      return;
    }

    try {
      setLoading(true);
      await api.post('/auth/verify-otp', { email, otp: otpCode });
      Toast.show({
        text1: 'OTP Verified',
        text2: 'Signup complete!',
        type: 'success',
      });
      router.push('/auth/signup-success');
    } catch (error: any) {
      console.error('OTP Verification Error:', error);
      Toast.show({
        text1: 'Verification Failed',
        text2: error.response?.data?.message || 'Invalid OTP or server error.',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    try {
      setLoading(true);
      await api.post('/auth/resend-signup-otp', { email });
      setOtp(['', '', '', '', '', '']);
      Toast.show({
        text1: 'OTP Resent',
        text2: 'A new OTP was sent to your email.',
        type: 'success',
      });
    } catch (error: any) {
      console.error('Resend OTP Error:', error);
      Toast.show({
        text1: 'Resend Failed',
        text2: error.response?.data?.message || 'Failed to resend OTP.',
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

        {/* Title & Info */}
        <View className="mb-8">
          <Text className="text-3xl font-extrabold text-gray-900 dark:text-white mb-2">OTP Verification</Text>
          <Text className="text-gray-600 dark:text-gray-300 mb-4">We need to verify your email</Text>
          <Text className="text-gray-600 dark:text-gray-300 mb-6">Enter the 6-digit OTP sent to your email.</Text>

          <View className="flex-row items-center border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-4 bg-gray-50 dark:bg-gray-800">
            <Ionicons name="mail-outline" size={20} color="#6B7280" />
            <Text className="text-gray-900 dark:text-white text-base ml-3">{email}</Text>
          </View>
        </View>

        {/* OTP Fields */}
        <View className="flex-row justify-between mb-4">
          {otp.map((digit, index) => (
            <TextInput
              key={index}
              ref={ref => {
                inputRefs.current[index] = ref;
              }}
              className="w-12 h-12 border border-gray-200 dark:border-gray-700 text-center text-lg rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white"
              value={digit}
              onChangeText={text => handleOtpChange(text, index)}
              maxLength={1}
              keyboardType="numeric"
              returnKeyType="next"
            />
          ))}
        </View>

        {/* Buttons */}
        <Button
          onPress={handleVerify}
          style={{ marginBottom: 16 }}
          title="Verify"
          size="medium"
          variant="primary"
          loading={loading}
          disabled={loading}
        />

        <TouchableOpacity
          className="border border-gray-200 dark:border-gray-700 p-3 rounded-xl bg-gray-50 dark:bg-gray-800"
          onPress={handleResendOTP}
        >
          <Text className="text-center text-gray-900 dark:text-white text-lg underline underline-offset-2">
            Resend OTP
          </Text>
        </TouchableOpacity>
      </View>
      <Toast />
    </SafeAreaView>
  );
};

export default VerifySignupOtp;
