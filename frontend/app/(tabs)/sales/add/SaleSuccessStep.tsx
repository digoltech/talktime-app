import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { FontAwesome } from '@expo/vector-icons';
import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/Button';
import { useSaleForm } from '@/context/SaleFormContext';

export default function SaleSuccessScreen() {
  const { resetForm } = useSaleForm();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();

  const handleDone = () => {
    resetForm();
    router.push('/(tabs)/sales');
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <View className="flex-1 justify-center items-center p-6">
        <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-8 w-full items-center">
          <View className="w-20 h-20 rounded-full bg-green-100 dark:bg-green-900/30 items-center justify-center mb-6">
            <FontAwesome name="check" size={40} color={isDark ? '#34D399' : '#10B981'} />
          </View>

          <Text className="text-xl font-bold text-gray-900 dark:text-white text-center mb-2">
            Sale Created Successfully
          </Text>
          <Text className="text-base text-gray-600 dark:text-gray-400 text-center mb-8">
            The sale has been recorded in the system
          </Text>

          <View className="w-full">
            <Button title="Done" variant="primary" size="small" onPress={handleDone} />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
