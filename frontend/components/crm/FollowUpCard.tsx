import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import type { FollowUp } from '@/types/crm/followup.types';

type Props = {
  item: FollowUp;
  onDone?: () => void;
  onReschedule?: () => void;
};

export function FollowUpCard({ item, onDone, onReschedule }: Props) {
  return (
    <View className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800 mb-3">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center flex-1">
          <View className="w-9 h-9 rounded-full bg-violet-100 dark:bg-violet-900/30 items-center justify-center mr-3">
            <MaterialIcons name="event-note" size={18} color="#6D00D9" />
          </View>
          <Text className="text-base font-semibold text-gray-900 dark:text-white">
            {item.customer?.name || `Follow-up #${item.id}`}
          </Text>
        </View>
        <Text className="text-xs px-2 py-1 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300">
          {item.status}
        </Text>
      </View>
      <Text className="text-sm text-gray-600 dark:text-gray-300 mt-1">
        {new Date(item.followUpDate).toLocaleString()}
      </Text>
      {!!item.note && <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">{item.note}</Text>}
      <View className="flex-row mt-3">
        {onDone && (
          <Pressable onPress={onDone} className="px-3 py-2 bg-emerald-600 rounded-lg mr-2">
            <Text className="text-white text-xs font-semibold">Mark Done</Text>
          </Pressable>
        )}
        {onReschedule && (
          <Pressable onPress={onReschedule} className="px-3 py-2 bg-gray-700 rounded-lg">
            <Text className="text-white text-xs font-semibold">Reschedule</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
