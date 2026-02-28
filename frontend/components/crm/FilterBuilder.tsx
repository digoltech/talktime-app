import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import type { CampaignFilter } from '@/types/crm/campaign.types';

type Props = {
  onApply: (filter: CampaignFilter) => void;
  loading?: boolean;
  selectedPreset?: CampaignFilter | null;
};

const splitCSV = (value: string) =>
  value
    .split(',')
    .map(v => v.trim())
    .filter(Boolean);

export function FilterBuilder({ loading, onApply, selectedPreset }: Props) {
  const [cities, setCities] = useState('');
  const [states, setStates] = useState('');
  const [tags, setTags] = useState('');
  const [audienceType, setAudienceType] = useState<'ALL' | 'EXISTING_CUSTOMERS' | 'NEW_LEADS'>('ALL');

  const filter = useMemo<CampaignFilter>(
    () => ({
      audienceType,
      cities: splitCSV(cities),
      states: splitCSV(states),
      tags: splitCSV(tags),
    }),
    [audienceType, cities, states, tags],
  );

  useEffect(() => {
    if (!selectedPreset) return;
    setAudienceType(selectedPreset.audienceType || 'ALL');
    setCities((selectedPreset.cities || []).join(', '));
    setStates((selectedPreset.states || []).join(', '));
    setTags((selectedPreset.tags || []).join(', '));
  }, [selectedPreset]);

  return (
    <View className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800">
      <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Recipient Filter</Text>
      <Text className="text-xs text-gray-500 dark:text-gray-400 mb-2">Audience Type</Text>
      <View className="flex-row gap-2 mb-3">
        <Pressable
          onPress={() => setAudienceType('ALL')}
          className={`px-3 py-2 rounded-lg border ${audienceType === 'ALL' ? 'bg-violet-600 border-violet-600' : 'bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-700'}`}
        >
          <Text
            className={`text-xs font-semibold ${audienceType === 'ALL' ? 'text-white' : 'text-gray-700 dark:text-gray-200'}`}
          >
            All
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setAudienceType('EXISTING_CUSTOMERS')}
          className={`px-3 py-2 rounded-lg border ${audienceType === 'EXISTING_CUSTOMERS' ? 'bg-amber-600 border-amber-600' : 'bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-700'}`}
        >
          <Text
            className={`text-xs font-semibold ${audienceType === 'EXISTING_CUSTOMERS' ? 'text-white' : 'text-gray-700 dark:text-gray-200'}`}
          >
            Existing Customer
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setAudienceType('NEW_LEADS')}
          className={`px-3 py-2 rounded-lg border ${audienceType === 'NEW_LEADS' ? 'bg-indigo-600 border-indigo-600' : 'bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-700'}`}
        >
          <Text
            className={`text-xs font-semibold ${audienceType === 'NEW_LEADS' ? 'text-white' : 'text-gray-700 dark:text-gray-200'}`}
          >
            New Lead
          </Text>
        </Pressable>
      </View>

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

      <Pressable disabled={loading} onPress={() => onApply(filter)} className="bg-violet-600 rounded-lg py-3">
        <Text className="text-center text-white font-semibold">{loading ? 'Applying...' : 'Apply Filter'}</Text>
      </Pressable>
    </View>
  );
}
