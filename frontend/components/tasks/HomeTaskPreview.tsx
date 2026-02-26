import { Pressable, Text, View } from 'react-native';

import type { AdminTask } from '@/types/task.types';

type HomeTaskPreviewProps = {
  tasks: AdminTask[];
  loading?: boolean;
  onViewAll: () => void;
};

const statusLabelMap = {
  IN_PROGRESS: 'In Progress',
  PENDING: 'Pending',
  REJECTED: 'Rejected',
  RESOLVED: 'Resolved',
} as const;

export function HomeTaskPreview({ tasks, loading = false, onViewAll }: HomeTaskPreviewProps) {
  const activeTasks = tasks.filter(task => task.status === 'PENDING' || task.status === 'IN_PROGRESS');
  const resolvedTasks = tasks.filter(task => task.status === 'RESOLVED');
  const featuredTask = activeTasks[0];

  return (
    <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800 shadow-sm">
      <View className="flex-row justify-between items-center mb-3">
        <Text className="text-md font-semibold text-gray-900 dark:text-white">Task Center</Text>
        <Pressable onPress={onViewAll}>
          <Text className="text-sm font-medium text-indigo-600 dark:text-indigo-400">View All</Text>
        </Pressable>
      </View>

      <View className="flex-row gap-2 mb-3">
        <View className="flex-1 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2">
          <Text className="text-[11px] font-semibold text-amber-700">Active</Text>
          <Text className="text-lg font-bold text-amber-800">{activeTasks.length}</Text>
        </View>
        <View className="flex-1 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2">
          <Text className="text-[11px] font-semibold text-emerald-700">Resolved</Text>
          <Text className="text-lg font-bold text-emerald-800">{resolvedTasks.length}</Text>
        </View>
      </View>

      {loading ? (
        <Text className="text-sm text-gray-500 dark:text-gray-400">Loading tasks...</Text>
      ) : tasks.length === 0 ? (
        <Text className="text-sm text-gray-500 dark:text-gray-400">No tasks available</Text>
      ) : (
        <View className="gap-2">
          {!!featuredTask && (
            <View className="rounded-xl px-3 py-3 border border-violet-200 dark:border-violet-700 bg-violet-50 dark:bg-violet-900/30">
              <Text className="text-[11px] font-semibold text-violet-700 dark:text-violet-300 mb-1">
                Active New Task
              </Text>
              <Text className="text-sm font-semibold text-gray-900 dark:text-white" numberOfLines={1}>
                {featuredTask.title}
              </Text>
              <View className="flex-row items-center justify-between mt-1">
                <Text className="text-xs text-gray-500 dark:text-gray-400">{featuredTask.priority}</Text>
                <Text className="text-xs text-violet-600 dark:text-violet-300">
                  {statusLabelMap[featuredTask.status] || featuredTask.status}
                </Text>
              </View>
            </View>
          )}

          {activeTasks.slice(1, 3).map(task => (
            <View
              key={task.id}
              className="rounded-xl px-3 py-2 border border-amber-200 dark:border-amber-700 bg-amber-50/60 dark:bg-amber-900/20"
            >
              <Text className="text-sm font-semibold text-gray-900 dark:text-white" numberOfLines={1}>
                {task.title}
              </Text>
              <Text className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                {statusLabelMap[task.status] || task.status}
              </Text>
            </View>
          ))}

          {resolvedTasks.length > 0 && (
            <View className="pt-1">
              <Text className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 mb-1">
                Recently Resolved
              </Text>
              {resolvedTasks.slice(0, 2).map(task => (
                <View
                  key={task.id}
                  className="rounded-lg px-3 py-2 border border-emerald-200 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-900/20 mb-2"
                >
                  <Text className="text-xs font-medium text-gray-900 dark:text-white" numberOfLines={1}>
                    {task.title}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}
