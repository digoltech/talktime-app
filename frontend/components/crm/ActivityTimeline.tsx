import { Text, View } from 'react-native';

import type { Activity } from '@/types/crm/activity.types';

type Props = {
  activities: Activity[];
};

export function ActivityTimeline({ activities }: Props) {
  return (
    <View>
      {activities.map(activity => (
        <View key={activity.id} className="flex-row mb-4">
          <View className="items-center mr-3">
            <View className="w-2.5 h-2.5 rounded-full bg-violet-600 mt-1" />
            <View className="w-px flex-1 bg-gray-300 dark:bg-gray-700 mt-1" />
          </View>
          <View className="flex-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-3">
            <Text className="text-sm font-semibold text-gray-900 dark:text-white">{activity.activityType}</Text>
            {!!activity.description && (
              <Text className="text-sm text-gray-600 dark:text-gray-300 mt-1">{activity.description}</Text>
            )}
            <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              {new Date(activity.createdAt).toLocaleString()}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
