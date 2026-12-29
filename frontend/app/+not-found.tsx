import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';

export default function NotFound() {
  const router = useRouter();
  const { isAuthenticated, role } = useAuth();

  const goHome = () => {
    if (!isAuthenticated) {
      router.replace('/auth/login');
      return;
    }
    const home =
      role === 'ADMIN'
        ? '/(tabs)/admin-home'
        : role === 'STORE_MANAGER'
          ? '/(tabs)/manager-home'
          : '/(tabs)/employee-home';
    router.replace(home as any);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <View className="flex-1 items-center justify-center px-6">
        <View
          style={M.soft}
          className="mb-6 h-20 w-20 items-center justify-center rounded-full bg-white dark:bg-gray-900"
        >
          <Feather name="search" size={30} color="#9CA3AF" />
        </View>
        <Text className={`text-[26px] font-extrabold ${M.ink}`}>Page not found</Text>
        <Text className={`mt-2 text-center text-[15px] leading-6 ${M.muted}`}>
          This screen moved or does not exist.
        </Text>
      </View>
      <View className="px-5 pb-6">
        <Pressable
          onPress={goHome}
          style={M.soft}
          className="h-14 items-center justify-center rounded-full bg-[#5B4BFF]"
        >
          <Text className="text-[16px] font-bold text-white">Go home</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
