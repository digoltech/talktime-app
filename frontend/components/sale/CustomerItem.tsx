import { View, Text } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';

import type { Customer } from '@/types/customer.types';

interface CustomerItemProps {
  item: Customer;
  isDark: boolean;
}

export const CustomerItem = ({ isDark, item }: CustomerItemProps) => (
  <View className="flex-row items-center justify-between p-2">
    <View className="flex-row items-center flex-1">
      <View className="w-12 h-12 rounded-full bg-primary/80 items-center justify-center mr-4">
        <Text className="text-white font-bold text-lg">{item.name.charAt(0).toUpperCase()}</Text>
      </View>
      <View className="flex-1">
        <Text className="text-base font-semibold text-gray-900 dark:text-white">{item.name}</Text>
        <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{item.email}</Text>
        <View className="flex-row items-center mt-1">
          <FontAwesome name="phone" size={10} color="#6B7280" />
          <Text className="text-base text-gray-500 dark:text-gray-400 ml-1">{item.phoneNumber}</Text>
        </View>
      </View>
    </View>
    <View className="items-end">
      <View
        className={`px-3 py-1 rounded-full ${
          item.role === 'CUSTOMER' ? 'bg-blue-100 dark:bg-blue-900' : 'bg-green-100 dark:bg-green-900'
        }`}
      >
        <Text
          className={`text-xs font-medium ${
            item.role === 'CUSTOMER' ? 'text-blue-800 dark:text-blue-200' : 'text-green-800 dark:text-green-200'
          }`}
        >
          {item.role}
        </Text>
      </View>
      <View className="flex-row items-center mt-1">
        <FontAwesome name="map-marker" size={10} color="#6B7280" />
        <Text className="text-sm text-gray-500 dark:text-gray-400 ml-1">{item.city}</Text>
      </View>
    </View>
  </View>
);
