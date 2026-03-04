import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import type { CampaignFilter } from '@/types/crm/campaign.types';

import { FormModal } from '@/components/common/FormModal';
import { Button } from '@/components/ui/Button';

type Props = {
  onApply: (filter: CampaignFilter) => void;
  loading?: boolean;
  selectedPreset?: CampaignFilter | null;
  submitLabel?: string;
};

const splitCSV = (value: string) =>
  value
    .split(',')
    .map(v => v.trim())
    .filter(Boolean);

const paymentMethodItems = ['CREDIT_CARD', 'DEBIT_CARD', 'UPI', 'CASH', 'NET_BANKING', 'EMI', 'OTHER'] as const;
const leadStageItems = ['NEW_LEAD', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'PROPOSAL_SENT', 'WON', 'LOST'] as const;

const formatLabel = (value: string) => value.replaceAll('_', ' ');

export function FilterBuilder({
  loading,
  onApply,
  selectedPreset,
  submitLabel = 'Apply Filter',
}: Props) {
  const [modalVisible, setModalVisible] = useState(false);
  const [cities, setCities] = useState('');
  const [states, setStates] = useState('');
  const [tags, setTags] = useState('');
  const [preferredPaymentBanks, setPreferredPaymentBanks] = useState('');
  const [leadBrands, setLeadBrands] = useState('');
  const [leadModels, setLeadModels] = useState('');
  const [leadColors, setLeadColors] = useState('');
  const [minLeadBudget, setMinLeadBudget] = useState('');
  const [maxLeadBudget, setMaxLeadBudget] = useState('');
  const [audienceType, setAudienceType] = useState<'ALL' | 'EXISTING_CUSTOMERS' | 'NEW_LEADS'>('ALL');
  const [preferredPaymentMethods, setPreferredPaymentMethods] = useState<string[]>([]);
  const [leadStatuses, setLeadStatuses] = useState<string[]>([]);

  const filter = useMemo<CampaignFilter>(
    () => ({
      audienceType,
      cities: splitCSV(cities),
      states: splitCSV(states),
      tags: splitCSV(tags),
      preferredPaymentBanks: splitCSV(preferredPaymentBanks),
      preferredPaymentMethods:
        preferredPaymentMethods.length > 0 ? (preferredPaymentMethods as CampaignFilter['preferredPaymentMethods']) : undefined,
      leadStatuses: leadStatuses.length > 0 ? leadStatuses : undefined,
      leadBrands: splitCSV(leadBrands),
      leadModels: splitCSV(leadModels),
      leadColors: splitCSV(leadColors),
      minLeadBudget: minLeadBudget ? Number(minLeadBudget) : undefined,
      maxLeadBudget: maxLeadBudget ? Number(maxLeadBudget) : undefined,
    }),
    [
      audienceType,
      cities,
      leadBrands,
      leadColors,
      leadModels,
      leadStatuses,
      maxLeadBudget,
      minLeadBudget,
      preferredPaymentBanks,
      preferredPaymentMethods,
      states,
      tags,
    ],
  );

  useEffect(() => {
    if (!selectedPreset) return;
    setAudienceType(selectedPreset.audienceType || 'ALL');
    setCities((selectedPreset.cities || []).join(', '));
    setStates((selectedPreset.states || []).join(', '));
    setTags((selectedPreset.tags || []).join(', '));
    setPreferredPaymentBanks((selectedPreset.preferredPaymentBanks || []).join(', '));
    setLeadBrands((selectedPreset.leadBrands || []).join(', '));
    setLeadModels((selectedPreset.leadModels || []).join(', '));
    setLeadColors((selectedPreset.leadColors || []).join(', '));
    setMinLeadBudget(
      selectedPreset.minLeadBudget !== undefined && selectedPreset.minLeadBudget !== null
        ? String(selectedPreset.minLeadBudget)
        : '',
    );
    setMaxLeadBudget(
      selectedPreset.maxLeadBudget !== undefined && selectedPreset.maxLeadBudget !== null
        ? String(selectedPreset.maxLeadBudget)
        : '',
    );
    setPreferredPaymentMethods(selectedPreset.preferredPaymentMethods || []);
    setLeadStatuses(selectedPreset.leadStatuses || []);
  }, [selectedPreset]);

  const activeCount = [
    cities,
    states,
    tags,
    preferredPaymentBanks,
    leadBrands,
    leadModels,
    leadColors,
    minLeadBudget,
    maxLeadBudget,
    preferredPaymentMethods.length ? '1' : '',
    leadStatuses.length ? '1' : '',
    audienceType !== 'ALL' ? audienceType : '',
  ].filter(Boolean).length;

  const toggleArrayValue = (current: string[], value: string, setter: (next: string[]) => void) => {
    setter(current.includes(value) ? current.filter(item => item !== value) : [...current, value]);
  };

  const applyFilter = () => {
    onApply(filter);
    setModalVisible(false);
  };

  return (
    <View>
      <Pressable
        onPress={() => setModalVisible(true)}
        className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-800"
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-sm font-semibold text-gray-900 dark:text-white">Audience Filters</Text>
            <Text className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {activeCount > 0
                ? `${activeCount} targeting filters selected`
                : 'Choose lead, payment, budget, and location filters'}
            </Text>
          </View>
          <Text className="text-xs font-semibold text-violet-600 dark:text-violet-400">Configure</Text>
        </View>
      </Pressable>

      <FormModal
        visible={modalVisible}
        title="Select Campaign Audience"
        description="Target by lead stage, product interest, payment preference, budget, and location."
        onClose={() => setModalVisible(false)}
      >
        <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          Audience Type
        </Text>
        <View className="mb-4 flex-row flex-wrap">
          {(['ALL', 'EXISTING_CUSTOMERS', 'NEW_LEADS'] as const).map(type => {
            const active = audienceType === type;
            return (
              <Pressable
                key={type}
                onPress={() => setAudienceType(type)}
                className={`mr-2 mb-2 rounded-full border px-3 py-2 ${
                  active
                    ? 'border-violet-600 bg-violet-600'
                    : 'border-gray-300 bg-white dark:border-gray-700 dark:bg-gray-800'
                }`}
              >
                <Text className={`text-xs font-semibold ${active ? 'text-white' : 'text-gray-700 dark:text-gray-200'}`}>
                  {formatLabel(type)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          Preferred Payment Methods
        </Text>
        <View className="mb-4 flex-row flex-wrap">
          {paymentMethodItems.map(method => {
            const active = preferredPaymentMethods.includes(method);
            return (
              <Pressable
                key={method}
                onPress={() => toggleArrayValue(preferredPaymentMethods, method, setPreferredPaymentMethods)}
                className={`mr-2 mb-2 rounded-full border px-3 py-2 ${
                  active
                    ? 'border-emerald-600 bg-emerald-600'
                    : 'border-gray-300 bg-white dark:border-gray-700 dark:bg-gray-800'
                }`}
              >
                <Text className={`text-[11px] font-semibold ${active ? 'text-white' : 'text-gray-700 dark:text-gray-200'}`}>
                  {formatLabel(method)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          Lead Stages
        </Text>
        <View className="mb-4 flex-row flex-wrap">
          {leadStageItems.map(stage => {
            const active = leadStatuses.includes(stage);
            return (
              <Pressable
                key={stage}
                onPress={() => toggleArrayValue(leadStatuses, stage, setLeadStatuses)}
                className={`mr-2 mb-2 rounded-full border px-3 py-2 ${
                  active
                    ? 'border-indigo-600 bg-indigo-600'
                    : 'border-gray-300 bg-white dark:border-gray-700 dark:bg-gray-800'
                }`}
              >
                <Text className={`text-[11px] font-semibold ${active ? 'text-white' : 'text-gray-700 dark:text-gray-200'}`}>
                  {formatLabel(stage)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          value={leadBrands}
          onChangeText={setLeadBrands}
          placeholder="Lead brands (comma separated)"
          placeholderTextColor="#9CA3AF"
          className="mb-2 rounded-lg bg-gray-100 px-3 py-2 text-gray-900 dark:bg-gray-800 dark:text-white"
        />
        <TextInput
          value={leadModels}
          onChangeText={setLeadModels}
          placeholder="Lead models (comma separated)"
          placeholderTextColor="#9CA3AF"
          className="mb-2 rounded-lg bg-gray-100 px-3 py-2 text-gray-900 dark:bg-gray-800 dark:text-white"
        />
        <TextInput
          value={leadColors}
          onChangeText={setLeadColors}
          placeholder="Lead colors (comma separated)"
          placeholderTextColor="#9CA3AF"
          className="mb-2 rounded-lg bg-gray-100 px-3 py-2 text-gray-900 dark:bg-gray-800 dark:text-white"
        />
        <TextInput
          value={preferredPaymentBanks}
          onChangeText={setPreferredPaymentBanks}
          placeholder="Preferred banks (comma separated)"
          placeholderTextColor="#9CA3AF"
          className="mb-2 rounded-lg bg-gray-100 px-3 py-2 text-gray-900 dark:bg-gray-800 dark:text-white"
        />
        <TextInput
          value={cities}
          onChangeText={setCities}
          placeholder="Cities (comma separated)"
          placeholderTextColor="#9CA3AF"
          className="mb-2 rounded-lg bg-gray-100 px-3 py-2 text-gray-900 dark:bg-gray-800 dark:text-white"
        />
        <TextInput
          value={states}
          onChangeText={setStates}
          placeholder="States (comma separated)"
          placeholderTextColor="#9CA3AF"
          className="mb-2 rounded-lg bg-gray-100 px-3 py-2 text-gray-900 dark:bg-gray-800 dark:text-white"
        />
        <TextInput
          value={tags}
          onChangeText={setTags}
          placeholder="Tags (comma separated)"
          placeholderTextColor="#9CA3AF"
          className="mb-2 rounded-lg bg-gray-100 px-3 py-2 text-gray-900 dark:bg-gray-800 dark:text-white"
        />

        <View className="mb-4 flex-row">
          <TextInput
            value={minLeadBudget}
            onChangeText={setMinLeadBudget}
            placeholder="Min Budget"
            keyboardType="numeric"
            placeholderTextColor="#9CA3AF"
            className="mr-2 flex-1 rounded-lg bg-gray-100 px-3 py-2 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
          <TextInput
            value={maxLeadBudget}
            onChangeText={setMaxLeadBudget}
            placeholder="Max Budget"
            keyboardType="numeric"
            placeholderTextColor="#9CA3AF"
            className="flex-1 rounded-lg bg-gray-100 px-3 py-2 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
        </View>

        <View className="flex-row">
          <View className="mr-2 flex-1">
            <Button title="Cancel" variant="outline" size="small" onPress={() => setModalVisible(false)} />
          </View>
          <View className="flex-1">
            <Button
              title={loading ? 'Applying...' : submitLabel}
              variant="primary"
              size="small"
              onPress={applyFilter}
              disabled={loading}
            />
          </View>
        </View>
      </FormModal>
    </View>
  );
}
