import { View, Text } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';

import type { Sale } from '@/types/sale.types';

interface SaleItemProps {
  item: Sale;
  isDark: boolean;
}

export const SaleItem = ({ isDark, item }: SaleItemProps) => {
  const getInventoryName = () => {
    if (item.inventoryType === 'OLD_PHONE' && item.inventory?.newPhone) {
      return `${item.inventory.newPhone.brand} ${item.inventory.newPhone.model}`;
    }
    return item.inventory?.name || 'Unknown Item';
  };

  return (
    <View className="flex-row items-center justify-between p-4">
      <View className="flex-row items-center flex-1">
        <View className="w-12 h-12 rounded-full bg-primary/80 items-center justify-center mr-4">
          <Text className="text-white font-bold text-lg">{item.customer.name.charAt(0).toUpperCase()}</Text>
        </View>
        <View className="flex-1">
          <Text className="text-base font-bold text-gray-900 dark:text-white">{item.customer.name}</Text>
          <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{getInventoryName()}</Text>
          <View className="flex-row items-center mt-1">
            <FontAwesome name="money" size={14} color="#6B7280" />
            <Text className="text-base font-semibold text-gray-500 dark:text-gray-400 ml-1">₹{item.totalPrice}</Text>
          </View>
        </View>
      </View>
      <View className="items-end">
        <View
          className={`px-3 py-1 rounded-full ${
            item.status === 'COMPLETED'
              ? 'bg-green-100 dark:bg-green-900'
              : item.status === 'PENDING'
              ? 'bg-yellow-100 dark:bg-yellow-900'
              : 'bg-red-100 dark:bg-red-900'
          }`}
        >
          <Text
            className={`text-xs font-medium ${
              item.status === 'COMPLETED'
                ? 'text-green-800 dark:text-green-200'
                : item.status === 'PENDING'
                ? 'text-yellow-800 dark:text-yellow-200'
                : 'text-red-800 dark:text-red-200'
            }`}
          >
            {item.status}
          </Text>
        </View>
        <View className="flex-row items-center mt-1">
          <FontAwesome
            name={item.paymentMethod === 'CARD' ? 'credit-card' : item.paymentMethod === 'UPI' ? 'mobile' : 'money'}
            size={14}
            color="#6B7280"
          />
          <Text className="text-base text-gray-500 dark:text-gray-400 ml-1">{item.paymentMethod}</Text>
        </View>
        {item.store.name && (
          <View className="flex-row items-center mt-1">
            <FontAwesome name="building" size={10} color="#6B7280" />
            <Text className="text-sm text-gray-500 dark:text-gray-400 ml-1">
              {item.store.id}-{item.store.name}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};
