import { useMemo, useState } from 'react';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';

import type { CampaignFilter } from '@/types/crm/campaign.types';

type Props = {
  onApply: (filter: CampaignFilter) => void;
  loading?: boolean;
};

const splitCSV = (value: string) =>
  value
    .split(',')
    .map(v => v.trim())
    .filter(Boolean);

export function FilterBuilder({ loading, onApply }: Props) {
  const [cities, setCities] = useState('');
  const [states, setStates] = useState('');
  const [tags, setTags] = useState('');
  const [hasPurchased, setHasPurchased] = useState(false);
  const [hasLead, setHasLead] = useState(false);

  const filter = useMemo<CampaignFilter>(
    () => ({
      cities: splitCSV(cities),
      hasLead,
      hasPurchased,
      states: splitCSV(states),
      tags: splitCSV(tags),
    }),
    [cities, states, tags, hasPurchased, hasLead],
  );

  return (
    <View className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800">
      <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Recipient Filter</Text>

      <TextInput
        value={cities}
        onChangeText={setCities}
        placeholder="Cities (comma separated)"
        placeholderTextColor="#9CA3AF"
        className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-3 py-2 mb-2"
      />
      <TextInput
        value={states}
        onChangeText={setStates}
        placeholder="States (comma separated)"
        placeholderTextColor="#9CA3AF"
        className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-3 py-2 mb-2"
      />
      <TextInput
        value={tags}
        onChangeText={setTags}
        placeholder="Tags (comma separated)"
        placeholderTextColor="#9CA3AF"
        className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-3 py-2 mb-3"
      />

      <View className="flex-row justify-between items-center mb-2">
        <Text className="text-sm text-gray-700 dark:text-gray-300">Has Purchased</Text>
        <Switch value={hasPurchased} onValueChange={setHasPurchased} />
      </View>
      <View className="flex-row justify-between items-center mb-4">
        <Text className="text-sm text-gray-700 dark:text-gray-300">Has Lead</Text>
        <Switch value={hasLead} onValueChange={setHasLead} />
      </View>

      <Pressable disabled={loading} onPress={() => onApply(filter)} className="bg-violet-600 rounded-lg py-3">
        <Text className="text-center text-white font-semibold">{loading ? 'Applying...' : 'Apply Filter'}</Text>
      </Pressable>
    </View>
  );
}
