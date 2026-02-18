import { ScrollView, View, Text, Pressable } from 'react-native';
import { useColorScheme } from 'nativewind';
import { CommonHeader } from '@/components/common/CommonHeader';
import { FontAwesome, MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import OldPhonesByBrand from '@/components/dashboard/OldPhonesByBrand';
import OldPhoneLiveStatus from '@/components/dashboard/OldPhoneLiveStatus';
import { Button } from '@/components/ui/Button';

const OldPhoneInventory = () => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();

  const bgColor = isDark ? 'bg-gray-900' : 'bg-gray-100';
  const cardBg = isDark ? 'bg-gray-800' : 'bg-white';
  const textColor = isDark ? 'text-white' : 'text-gray-900';

  return (
    <ScrollView
      className={`flex-1 ${bgColor}`}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
    >
      <Button
        title="Check New Phone Stats"
        onPress={() => router.push('/(tabs)/admin-home/NewPhoneInventory')}
        size="small"
        style={{ marginHorizontal: 6, marginBottom: 12 }}
      />

      {/* Summary Card */}
      <View className={`${cardBg} rounded-2xl border border-gray-200 dark:border-gray-700  mb-6 p-4`}>
        <Text className={`text-lg font-bold ${textColor} mb-1`}>Overview</Text>
        <Text className="text-sm text-gray-500 dark:text-gray-400">
          Insights and analytics for your old phone stock, refurbishments, and sales activity.
        </Text>
      </View>

      {/* Dashboard Components */}
      <View className="space-y-6">
        <OldPhoneLiveStatus />
        <OldPhonesByBrand />
      </View>
    </ScrollView>
  );
};

export default OldPhoneInventory;
export { OldPhoneInventory };
