import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AuthButton, AuthScreen } from '@/components/auth/AuthKit';

const SignupSuccess = () => {
  const router = useRouter();

  return (
    <AuthScreen footer={<AuthButton title="Go to login" onPress={() => router.replace('/auth/login')} />}>
      <View className="flex-1 items-center justify-center pb-24">
        <View className="w-[88px] h-[88px] rounded-full items-center justify-center bg-[#34C759] mb-5">
          <Ionicons name="checkmark" size={48} color="#FFFFFF" />
        </View>
        <Text className="text-[28px] font-extrabold tracking-tight text-[#15121F] dark:text-white mb-4">
          You&apos;re all set
        </Text>
        <Text className="text-[15px] leading-[21px] text-center text-[#6B6780] dark:text-gray-400">
          Your manager will add you to a store.{'\n'}Then you can start making bills.
        </Text>
      </View>
    </AuthScreen>
  );
};

export default SignupSuccess;
