import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import crmIntelligenceService from '@/services/crm/intelligence.service';

const DEFAULT_WEIGHTS = {
  dataCompletenessBonus: 5,
  dataMissingPenalty: -10,
  engagementPurchaseBonus: 12,
  engagementRepeatBonus: 8,
  engagementRecentInteractionBonus: 10,
  followUpMissedPenalty: -20,
  followUpOverduePenalty: -15,
  followUpRecentCompletedBonus: 15,
  paymentAlignmentBonus: 10,
  recencyFreshBonus: 10,
  recencyStalePenalty: -10,
  recencyWarmBonus: 4,
  statusInterested: 30,
  statusNegotiation: 45,
  statusPending: 10,
  statusWon: 60,
};

const DEFAULT_THRESHOLDS = {
  high: 75,
  low: 35,
  medium: 55,
};

export default function CRMRuleConfigScreen() {
  const { accessToken, role, storeId } = useAuth();
  const numericStoreId = storeId ? Number(storeId) : undefined;
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [weightsJson, setWeightsJson] = useState(JSON.stringify(DEFAULT_WEIGHTS, null, 2));
  const [thresholdsJson, setThresholdsJson] = useState(JSON.stringify(DEFAULT_THRESHOLDS, null, 2));

  const canEdit = role === 'ADMIN' || role === 'STORE_MANAGER';
  const scopeType = useMemo<'GLOBAL' | 'STORE'>(() => (role === 'ADMIN' ? 'GLOBAL' : 'STORE'), [role]);

  const loadConfig = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await crmIntelligenceService.getRuleConfig<any>(numericStoreId, { accessToken });
      const effective = res.data?.data?.effective;
      if (effective?.weights) {
        setWeightsJson(JSON.stringify(effective.weights, null, 2));
      }
      if (effective?.thresholds) {
        setThresholdsJson(JSON.stringify(effective.thresholds, null, 2));
      }
    } catch (error) {
      notifyError(error, { title: 'Failed to load rule config' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, [accessToken, numericStoreId]);

  const save = async () => {
    if (!accessToken || !canEdit) return;
    setSaving(true);
    try {
      const weights = JSON.parse(weightsJson);
      const thresholds = JSON.parse(thresholdsJson);
      await crmIntelligenceService.updateRuleConfig(
        {
          scopeType,
          ...(scopeType === 'STORE' && numericStoreId ? { storeId: numericStoreId } : {}),
          thresholds,
          weights,
        },
        { accessToken },
      );
      notifySuccess('Rule config saved');
      await loadConfig();
    } catch (error) {
      notifyError(error, { title: 'Failed to save rule config' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
          <Text className="text-sm font-semibold text-gray-900 dark:text-white">CRM Rule Configuration</Text>
          <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Scope: {scopeType} {scopeType === 'STORE' && numericStoreId ? `(Store #${numericStoreId})` : ''}
          </Text>
        </View>

        <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
          <Text className="text-xs font-semibold text-gray-600 dark:text-gray-300 mb-2">Thresholds JSON</Text>
          <TextInput
            value={thresholdsJson}
            onChangeText={setThresholdsJson}
            editable={canEdit}
            multiline
            className="min-h-[120px] bg-gray-100 dark:bg-gray-800 rounded-lg p-3 text-xs text-gray-900 dark:text-white"
          />
        </View>

        <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
          <Text className="text-xs font-semibold text-gray-600 dark:text-gray-300 mb-2">Weights JSON</Text>
          <TextInput
            value={weightsJson}
            onChangeText={setWeightsJson}
            editable={canEdit}
            multiline
            className="min-h-[260px] bg-gray-100 dark:bg-gray-800 rounded-lg p-3 text-xs text-gray-900 dark:text-white"
          />
        </View>

        <View className="flex-row">
          <Pressable
            onPress={loadConfig}
            disabled={loading}
            className="flex-1 bg-gray-200 dark:bg-gray-800 rounded-lg py-3 mr-2"
          >
            <Text className="text-center text-gray-800 dark:text-gray-200 font-semibold text-sm">
              {loading ? 'Loading...' : 'Reload'}
            </Text>
          </Pressable>
          <Pressable onPress={save} disabled={saving || !canEdit} className="flex-1 bg-violet-600 rounded-lg py-3">
            <Text className="text-center text-white font-semibold text-sm">
              {saving ? 'Saving...' : 'Save Config'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
