import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Image, Text, TouchableOpacity, useColorScheme, View } from 'react-native';

import api from '@/services/auth.service';
import { notifyError } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import { loginSchema } from '@/validation/AuthValidation';
import { AuthButton, AuthField, AuthScreen } from '@/components/auth/AuthKit';
const Login = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { login } = useAuth();
  const isDark = useColorScheme() === 'dark';
  const logo = isDark ? require('@/assets/images/dark-logo.png') : require('@/assets/images/light-logo.png');

  const handleLogin = async () => {
    try {
      const trimmedIdentifier = identifier.trim();
      loginSchema.parse({ identifier: trimmedIdentifier, password });

      setLoading(true);
      const response = await api.login({ identifier: trimmedIdentifier, password });

      const { accessToken, refreshToken, user } = response.data.data;
      const userId = String(user.id);
      const role = user.role;
      const storeId = user.storeId ? String(user.storeId) : '';

      await login(accessToken, refreshToken, userId, role, storeId);

      if (role === 'ADMIN') {
        router.replace('/(tabs)/admin-home');
      } else if (role === 'EMPLOYEE') {
        router.replace('/(tabs)/employee-home');
      } else if (role === 'STORE_MANAGER') {
        router.replace('/(tabs)/manager-home');
      } else {
        router.replace('/auth/login');
      }
    } catch (error: any) {
      if (error.name === 'ZodError') {
        notifyError(error.errors[0].message, { title: 'Validation Error' });
      } else if (error.response?.status === 401) {
        notifyError(error, {
          fallbackMessage: 'Please check your email or password.',
          title: 'Invalid Credentials',
        });
      } else if (error.response?.status === 429) {
        notifyError(error, {
          fallbackMessage: 'Please try again after some time.',
          title: 'Too Many Requests',
        });
      } else {
        notifyError(error, {
          fallbackMessage: 'Unable to log in. Please try again.',
          title: 'Login Failed',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreen
      footer={
        <>
          <AuthButton title="Log in" onPress={handleLogin} loading={loading} />
          <View className="flex-row justify-center mt-3">
            <Text className="text-sm text-[#6B6780] dark:text-gray-400">New here? </Text>
            <TouchableOpacity onPress={() => router.push('/auth/signup')}>
              <Text className="text-sm font-bold text-[#5B4BFF]">Create account</Text>
            </TouchableOpacity>
          </View>
        </>
      }
    >
      <Image
        source={logo}
        accessibilityLabel="Talk Time Mobile"
        resizeMode="contain"
        style={{ height: 89, marginBottom: 12, marginLeft: -5, marginTop: 64, width: 180 }}
      />
      <Text className="text-[28px] font-extrabold tracking-tight text-[#15121F] dark:text-white">Welcome back</Text>
      <Text className="text-[15px] text-[#6B6780] dark:text-gray-400 mb-5">Log in to ERP</Text>

      <AuthField
        label="Email or phone"
        value={identifier}
        onChangeText={setIdentifier}
        placeholder="Enter email or phone"
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <AuthField label="Password" password value={password} onChangeText={setPassword} placeholder="Enter password" />

      <TouchableOpacity className="self-end" onPress={() => router.push('/auth/forgot-password')}>
        <Text className="text-sm font-bold text-[#5B4BFF]">Forgot password?</Text>
      </TouchableOpacity>
    </AuthScreen>
  );
};

export default Login;
