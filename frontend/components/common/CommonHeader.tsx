import { View, Text } from 'react-native';

interface CommonHeaderProps {
  title: string;
  totalItems?: number;
  description?: string;
}

export function CommonHeader({ description, title, totalItems }: CommonHeaderProps) {
  return (
    <View className="mt-2 px-6 pt-8 pb-4">
      <View className="flex-row items-center justify-between mb-0">
        <View className="flex-1">
          <Text className="text-3xl font-bold text-gray-900 dark:text-white">{title}</Text>
          <Text className="text-base text-gray-500 dark:text-gray-400 mt-2">{description}</Text>
        </View>
        {totalItems !== undefined && (
          <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 shadow-sm border border-gray-100 dark:border-gray-800">
            <Text className="text-2xl font-extrabold text-primary dark:text-white">{totalItems}</Text>
            <Text className="text-base text-gray-700 dark:text-gray-200">Total {title.split(' ')[1]}</Text>
          </View>
        )}
      </View>
    </View>
  );
}
