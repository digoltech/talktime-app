import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import type { MessageTemplate } from '@/types/crm/template.types';

type Props = {
  item: MessageTemplate;
  onPress?: () => void;
};

export function TemplateCard({ item, onPress }: Props) {
  const showSimulationHint = item.type === 'WHATSAPP' && item.whatsappStatus === 'PENDING_APPROVAL';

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
      {showSimulationHint && (
        <View className="mt-3 flex-row items-start rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-900/50 dark:bg-amber-950/30">
          <MaterialIcons name="auto-awesome" size={14} color="#B45309" />
          <Text className="ml-2 flex-1 text-[11px] leading-4 text-amber-800 dark:text-amber-200">
            Simulated approval in progress. This will auto-approve shortly.
          </Text>
        </View>
      )}
    </Pressable>
  );
}
