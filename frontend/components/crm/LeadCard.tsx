import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import type { Lead } from '@/types/crm/lead.types';

type Props = {
  item: Lead;
  onPress?: () => void;
};

export function LeadCard({ item, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800 mb-3"
    >
      <View className="flex-row justify-between items-start">
        <View className="flex-row items-center flex-1">
          <View className="w-9 h-9 rounded-full bg-violet-100 dark:bg-violet-900/30 items-center justify-center mr-3">
            <MaterialIcons name="person-search" size={18} color="#6D00D9" />
          </View>
          <View className="flex-1">
            <Text className="text-base font-semibold text-gray-900 dark:text-white">
              {item.customer?.name || `Lead #${item.id}`}
            </Text>
            <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {item.customer?.phoneNumber || 'No phone'}
            </Text>
          </View>
        </View>
        <Text className="text-xs px-2 py-1 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300">
          {item.status}
        </Text>
      </View>
      <Text className="text-sm text-gray-600 dark:text-gray-300 mt-1">
        {[item.brand, item.model, item.color].filter(Boolean).join(' • ') || 'General inquiry'}
      </Text>
      {!!item.preferredPaymentMethod && (
        <Text className="text-xs text-violet-700 dark:text-violet-300 mt-1">
          Preferred Payment: {item.preferredPaymentMethod}
          {!!item.preferredPaymentBank ? ` (${item.preferredPaymentBank})` : ''}
        </Text>
      )}
      <View className="flex-row items-center justify-end mt-2">
        <MaterialIcons name="chevron-right" size={18} color="#9CA3AF" />
      </View>
    </Pressable>
  );
}
