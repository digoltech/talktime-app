import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View, ActivityIndicator } from 'react-native';

import { useAuth } from '@/context/AuthContext';

const RoleRedirect = () => {
  const router = useRouter();
  const { loading, role } = useAuth();
  const hasRedirected = useRef(false);

  useEffect(() => {
    if (!loading && role && !hasRedirected.current) {
      hasRedirected.current = true;

      // --- UPDATED PATHS FOR SINGLE TAB FOLDER ---
      if (role === 'ADMIN') {
        router.replace('/(tabs)/admin-home');
      } else if (role === 'EMPLOYEE') {
        router.replace('/(tabs)/employee-home');
      } else if (role === 'STORE_MANAGER') {
        router.replace('/(tabs)/manager-home');
      } else {
        router.replace('/auth/login');
      }
    } else if (!loading && !role && !hasRedirected.current) {
      // Handle case where there is no role/user loaded
      hasRedirected.current = true;
      router.replace('/auth/login');
    }
  }, [role, loading]);

  if (loading || !role) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return null;
};

export default RoleRedirect;
