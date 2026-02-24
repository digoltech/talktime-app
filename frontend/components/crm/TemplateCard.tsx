import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import type { MessageTemplate } from '@/types/crm/template.types';

type Props = {
  item: MessageTemplate;
  onPress?: () => void;
};

export function TemplateCard({ item, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800 mb-3"
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center flex-1">
          <View className="w-9 h-9 rounded-full bg-violet-100 dark:bg-violet-900/30 items-center justify-center mr-3">
            <MaterialIcons name="article" size={18} color="#6D00D9" />
          </View>
          <Text className="text-base font-semibold text-gray-900 dark:text-white flex-1">{item.displayName}</Text>
        </View>
        <Text className="text-xs px-2 py-1 rounded-full bg-sky-100 dark:bg-sky-900/30 text-sky-800 dark:text-sky-300">
          {item.whatsappStatus}
        </Text>
      </View>
      <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">
        {item.name} • {item.category}
      </Text>
    </Pressable>
  );
}
