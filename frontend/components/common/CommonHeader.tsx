import { useRouter } from 'expo-router';
import { FontAwesome } from '@expo/vector-icons';
import { Pressable, View, Text } from 'react-native';

interface CommonHeaderProps {
  title: string;
  totalItems?: number;
  description?: string;
  showBackButton?: boolean;
  onBackPress?: () => void;
  rightActionIcon?: keyof typeof FontAwesome.glyphMap;
  onRightActionPress?: () => void;
}

export function CommonHeader({
  description,
  title,
  totalItems,
  showBackButton = false,
  onBackPress,
  rightActionIcon,
  onRightActionPress,
}: CommonHeaderProps) {
  const router = useRouter();

  return (
    <View className="flex-row items-center justify-between mb-0 mt-2 px-6 pt-6 pb-4">
      {showBackButton && (
        <View className="mb-4">
          <Pressable
            onPress={() => (onBackPress ? onBackPress() : router.back())}
            className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 items-center justify-center"
          >
            <FontAwesome name="arrow-left" size={16} color="#6B7280" />
          </Pressable>
        </View>
      )}
      <View className="flex-row items-center justify-center mb-0">
        <View className="flex-1">
          <Text className="text-3xl font-bold text-gray-900 dark:text-white">{title}</Text>
          {!!description && <Text className="text-base text-gray-500 dark:text-gray-400 mt-2">{description}</Text>}
        </View>
        {!!rightActionIcon && !!onRightActionPress && (
          <Pressable
            onPress={onRightActionPress}
            className="w-10 h-10 rounded-full bg-violet-100 dark:bg-violet-900/50 items-center justify-center mr-2"
          >
            <FontAwesome name={rightActionIcon} size={16} color="#7C3AED" />
          </Pressable>
        )}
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
