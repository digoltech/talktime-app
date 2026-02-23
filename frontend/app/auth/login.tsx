import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { View, Text, TextInput, TouchableOpacity, Image, StatusBar, useColorScheme } from 'react-native';
import api from '@/services/auth.service';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { loginSchema } from '@/validation/AuthValidation';
import { notifyError } from '@/lib/toast';
const Login = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { login } = useAuth();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const imgSrc = isDark ? require('@/assets/images/dark-logo.png') : require('@/assets/images/light-logo.png');

  const handleLogin = async () => {
    try {
      loginSchema.parse({ identifier, password });

      setLoading(true);
      const response = await api.login({ identifier, password });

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
        notifyError('Please check your email or password.', { title: 'Invalid Credentials' });
      } else if (error.response?.status === 429) {
        notifyError('Please try again after some time.', { title: 'Too Many Requests' });
      } else {
        notifyError('Please try again later.', { title: 'Something went wrong' });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />
      <View className="flex-1 rounded-t-3xl px-6 py-8 bg-white dark:bg-gray-900 shadow-lg border border-gray-100 dark:border-gray-800">
        <View className="flex-row justify-center mb-2">
          <Image source={imgSrc} style={{ height: 180, width: 220 }} resizeMode="contain" />
        </View>

        <View className="mb-8">
          <Text className="text-3xl font-extrabold text-gray-900 dark:text-white mb-2">Log in to your account</Text>
          <View className="flex-row">
            <Text className="text-gray-600 dark:text-gray-300">Don't have an account? </Text>
            <TouchableOpacity onPress={() => router.push('/auth/signup')}>
              <Text className="text-primary font-medium underline underline-offset-2">Sign Up</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View className="mb-4">
          <View className="flex-row items-center border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-4 bg-gray-50 dark:bg-gray-800">
            <Ionicons name="mail-outline" size={20} color="#6B7280" />
            <TextInput
              className="flex-1 text-gray-900 dark:text-white text-base ml-3"
              placeholder="Email or Phone Number"
              value={identifier}
              onChangeText={setIdentifier}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholderTextColor="#9CA3AF"
            />
          </View>
        </View>

        <View className="mb-4">
          <View className="flex-row items-center border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-4 bg-gray-50 dark:bg-gray-800">
            <Ionicons name="lock-closed-outline" size={20} color="#6B7280" />
            <TextInput
              className="flex-1 text-gray-900 dark:text-white text-base ml-3"
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              placeholderTextColor="#9CA3AF"
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Ionicons name={showPassword ? 'eye-outline' : 'eye-off-outline'} size={20} color="#9CA3AF" />
            </TouchableOpacity>
          </View>
        </View>

        <View className="flex-row justify-between items-center mb-8">
          <TouchableOpacity className="flex-row items-center" onPress={() => setRememberMe(!rememberMe)}>
            <View
              className={`w-5 h-5 rounded border-2 ${
                rememberMe ? 'bg-primary border-primary' : 'border-gray-300 dark:border-gray-600'
              } mr-3 items-center justify-center`}
            >
              {rememberMe && <Ionicons name="checkmark" size={12} color="white" />}
            </View>
            <Text className="text-gray-700 dark:text-gray-300 text-sm">Remember me</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push('/auth/forgot-password')}>
            <Text className="text-primary text-sm font-medium underline underline-offset-2">Forgot Password?</Text>
          </TouchableOpacity>
        </View>

        <Button
          onPress={handleLogin}
          style={{ marginBottom: 24 }}
          title="Log In"
          size="medium"
          variant="primary"
          loading={loading}
        />
      </View>
    </SafeAreaView>
  );
};

export default Login;
