import { useRouter } from 'expo-router';
import { View, Text, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';

const SignupSuccess = () => {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />
      <View className="flex-1 rounded-t-3xl px-6 py-8 items-center bg-white dark:bg-gray-900 shadow-lg border border-gray-100 dark:border-gray-800">
        <Text className="text-3xl font-extrabold text-gray-900 dark:text-white mb-8">Verification Success</Text>
        <Button
          onPress={() => router.push('/auth/login')}
          style={{ marginBottom: 24 }}
          title="Continue"
          size="medium"
          variant="primary"
        />
      </View>
    </SafeAreaView>
  );
};

export default SignupSuccess;
