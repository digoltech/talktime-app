import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type Props = {
  actionLabel?: string;
  description: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  onAction?: () => void;
  title: string;
};

export function CrmEmptyState({ actionLabel, description, icon, onAction, title }: Props) {
  return (
    <View className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl px-4 py-6 items-center">
      <View className="w-12 h-12 rounded-full bg-violet-100 dark:bg-violet-900/30 items-center justify-center mb-3">
        <MaterialIcons name={icon} size={22} color="#6D00D9" />
      </View>
      <Text className="text-base font-semibold text-gray-900 dark:text-white">{title}</Text>
      <Text className="text-sm text-gray-600 dark:text-gray-300 mt-1 text-center">{description}</Text>
      {actionLabel && onAction && (
        <Pressable onPress={onAction} className="mt-4 bg-violet-600 rounded-lg px-4 py-2.5">
          <Text className="text-white text-sm font-semibold">{actionLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}
