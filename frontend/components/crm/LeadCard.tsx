import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import type { Lead } from '@/types/crm/lead.types';

type Props = {
  item: Lead;
  onPress?: () => void;
};

const formatLabel = (value?: string | null) => (value ? value.replaceAll('_', ' ') : '');

export function LeadCard({ item, onPress }: Props) {
  const score = typeof item.leadScore === 'number' ? item.leadScore : 0;
  const scoreBand = score >= 75 ? 'High' : score >= 55 ? 'Medium' : 'Low';
  const scoreBg =
    score >= 75
      ? 'bg-emerald-100 dark:bg-emerald-900/30'
      : score >= 55
        ? 'bg-amber-100 dark:bg-amber-900/30'
        : 'bg-gray-200 dark:bg-gray-800';
  const scoreColor =
    score >= 75
      ? 'text-emerald-700 dark:text-emerald-300'
      : score >= 55
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-gray-700 dark:text-gray-300';
  const stage = item.pipelineStage || item.status;
  const source = item.leadSource;
  const isOverdue = !!item.nextFollowUp && new Date(item.nextFollowUp).getTime() < Date.now() && !['WON', 'LOST'].includes(stage);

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
              {!!item.owner?.name ? `  •  ${item.owner.name}` : ''}
            </Text>
          </View>
        </View>
        <Text className="text-xs px-2 py-1 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300">
          {formatLabel(stage)}
        </Text>
      </View>
      <Text className="text-sm text-gray-600 dark:text-gray-300 mt-1">
        {[item.brand, item.model, item.color].filter(Boolean).join(' • ') || 'General inquiry'}
      </Text>

      <View className="flex-row flex-wrap items-center mt-2">
        <Text className={`text-[11px] px-2 py-1 rounded-full ${scoreBg} ${scoreColor} mr-2 mb-1`}>
          Score {score} ({scoreBand})
        </Text>
        {!!source && (
          <Text className="text-[11px] px-2 py-1 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 mr-2 mb-1">
            {formatLabel(source)}
          </Text>
        )}
        {!!item.purchaseTimeline && (
          <Text className="text-[11px] px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 mr-2 mb-1">
            {formatLabel(item.purchaseTimeline)}
          </Text>
        )}
        {isOverdue && (
          <Text className="text-[11px] px-2 py-1 rounded-full bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 mb-1">
            Overdue
          </Text>
        )}
      </View>

      {(item.budgetMin || item.budgetMax || item.isDecisionMaker !== null) && (
        <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          {item.budgetMin || item.budgetMax
            ? `Budget ${item.budgetMin ?? '?'} - ${item.budgetMax ?? '?'}`
            : 'Budget not qualified'}
          {typeof item.isDecisionMaker === 'boolean' ? ` • ${item.isDecisionMaker ? 'Decision maker' : 'Not decision maker'}` : ''}
        </Text>
      )}

      {!!item.preferredPaymentMethod && (
        <Text className="text-xs text-violet-700 dark:text-violet-300 mt-1">
          Preferred Payment: {formatLabel(item.preferredPaymentMethod)}
          {!!item.preferredPaymentBank ? ` (${item.preferredPaymentBank})` : ''}
        </Text>
      )}

      <View className="flex-row items-center justify-end mt-2">
        <MaterialIcons name="chevron-right" size={18} color="#9CA3AF" />
      </View>
    </Pressable>
  );
}
