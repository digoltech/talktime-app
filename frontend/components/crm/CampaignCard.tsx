import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import type { Campaign } from '@/types/crm/campaign.types';

type Props = {
  item: Campaign;
  onPress?: () => void;
};

export function CampaignCard({ item, onPress }: Props) {
  const showSimulationHint = item.status === 'SENDING';

  return (
    <Pressable
      onPress={onPress}
      className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800 mb-3"
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center flex-1">
          <View className="w-9 h-9 rounded-full bg-violet-100 dark:bg-violet-900/30 items-center justify-center mr-3">
            <MaterialIcons name="record-voice-over" size={18} color="#6D00D9" />
          </View>
          <Text className="text-base font-semibold text-gray-900 dark:text-white flex-1">{item.title}</Text>
        </View>
        <Text className="text-xs px-2 py-1 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-800 dark:text-violet-300">
          {item.status}
        </Text>
      </View>
      <Text numberOfLines={2} className="text-sm text-gray-600 dark:text-gray-300 mt-1">
        {item.message}
      </Text>
      <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">
        Recipients: {item._count?.recipients ?? item.sentToCount ?? 0}
      </Text>
      {showSimulationHint && (
        <View className="mt-3 flex-row items-start rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 dark:border-emerald-900/50 dark:bg-emerald-950/30">
          <MaterialIcons name="bolt" size={14} color="#047857" />
          <Text className="ml-2 flex-1 text-[11px] leading-4 text-emerald-800 dark:text-emerald-200">
            Simulated WhatsApp delivery is updating this campaign now.
          </Text>
        </View>
      )}
    </Pressable>
  );
}
