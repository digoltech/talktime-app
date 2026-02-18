import { ScrollView, View, Text, Pressable, StatusBar } from 'react-native';
import { useColorScheme } from 'nativewind';
import { FontAwesome, MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import LowStockAlerts from '@/components/dashboard/LowStockAlerts';
import PhonesByBrand from '@/components/dashboard/PhonesByBrand';
import { CommonHeader } from '@/components/common/CommonHeader';
import { Button } from '@/components/ui/Button';

const NewPhoneInventory = () => {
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
      <View className="mt-4">
        <CommonHeader title="New Phone Stats" />
      </View>
      {/* Header Section */}
      <View className="flex-row items-center justify-around mb-4">
        <View className="flex-row items-center">
          <Pressable onPress={() => router.back()} className="p-2 mr-3 bg-gray-200 dark:bg-gray-800 rounded-full ">
            <FontAwesome name="arrow-left" size={18} color={isDark ? '#E5E7EB' : '#374151'} />
          </Pressable>
        </View>

        <Button
          onPress={() => router.push('/(tabs)/manager-home/OldPhoneInventory')}
          title="View Old Phone Inventory"
          variant="secondary"
          size="small"
        />
      </View>

      {/* Summary Card */}
      <View className={`${cardBg} rounded-2xl border border-gray-200 dark:border-gray-700  mb-6 p-4`}>
        <Text className={`text-lg font-bold ${textColor} mb-1`}>Overview</Text>
        <Text className="text-sm text-gray-500 dark:text-gray-400">
          Insights and analytics for your new phone stock and sales distribution.
        </Text>
      </View>

      {/* Dashboard Components */}
      <View className="space-y-6">
        <LowStockAlerts />
        <PhonesByBrand />
      </View>

      {/* Bottom Section for Navigation */}
      <View className="mt-8 px-2">
        <Pressable
          onPress={() => router.push('/(tabs)/manager-home/OldPhoneInventory')}
          className="w-full py-4 bg-gradient-to-r from-indigo-600 to-violet-600 rounded-2xl items-center"
        >
          <Text className="text-white text-base font-semibold">Go to Old Phone Inventory</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
};

export default NewPhoneInventory;
export { NewPhoneInventory };
