import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import opsService from '@/services/ops.service';
import { scheduleAfterRender } from '@/utils/scheduleAfterRender';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';
import crmIntelligenceService from '@/services/crm/intelligence.service';

const DEFAULT_WEIGHTS: Record<string, number> = {
  dataCompletenessBonus: 5,
  dataMissingPenalty: -10,
  engagementPurchaseBonus: 12,
  engagementRecentInteractionBonus: 10,
  engagementRepeatBonus: 8,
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

const DEFAULT_THRESHOLDS = { high: 75, low: 35, medium: 55 };

const SLIDER_ROWS = [
  { key: 'statusNegotiation', label: 'Buying soon', max: 60, min: 15 },
  { key: 'engagementPurchaseBonus', label: 'Budget matches stock', max: 40, min: 5 },
  { key: 'engagementRecentInteractionBonus', label: 'Replied on WhatsApp', max: 40, min: 5 },
  { key: 'engagementRepeatBonus', label: 'Old customer', max: 35, min: 0 },
] as const;

export default function CRMRuleConfigScreen() {
  const router = useRouter();
  const { accessToken, role, storeId } = useAuth();
  const numericStoreId = storeId ? Number(storeId) : undefined;
  const canEdit = role === 'ADMIN' || role === 'STORE_MANAGER';

  const [scope, setScope] = useState<'ALL' | 'STORE'>(role === 'ADMIN' ? 'ALL' : 'STORE');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [weights, setWeights] = useState<Record<string, number>>(DEFAULT_WEIGHTS);
  const [thresholds, setThresholds] = useState(DEFAULT_THRESHOLDS);
  const [opsRules, setOpsRules] = useState<{
    discountApprovalHours?: number;
    followUpEscalationMinutes?: number;
    leadResponseHours?: number;
    staleLeadHours?: number;
  } | null>(null);

  const loadConfig = useCallback(async () => {
    if (!accessToken) return;
    try {
      setLoading(true);
      const scopedStore = scope === 'STORE' ? numericStoreId : undefined;
      const [cfgRes, opsRes] = await Promise.allSettled([
        crmIntelligenceService.getRuleConfig<any>(scopedStore, {
          accessToken,
        }),
        opsService.getRules<any>(scopedStore ? { storeId: scopedStore } : undefined, { accessToken }),
      ]);
      if (cfgRes.status === 'fulfilled') {
        const effective = cfgRes.value.data?.data?.effective;
        if (effective?.weights) setWeights({ ...DEFAULT_WEIGHTS, ...effective.weights });
        if (effective?.thresholds) setThresholds({ ...DEFAULT_THRESHOLDS, ...effective.thresholds });
      }
      if (opsRes.status === 'fulfilled') {
        setOpsRules(opsRes.value.data?.data?.rules ?? null);
      }
    } catch (error) {
      notifyError(error, { title: 'Failed to load lead rules' });
    } finally {
      setLoading(false);
    }
  }, [accessToken, numericStoreId, scope]);

  useEffect(() => {
    return scheduleAfterRender(() => {
      void loadConfig();
    });
  }, [loadConfig]);

  const handleSave = async () => {
    if (!accessToken) return;
    if (!canEdit) {
      notifyInfo('View only', 'Manager or owner can update lead rules.');
      return;
    }
    if (scope === 'ALL' && role !== 'ADMIN') {
      notifyInfo('Owner only', 'Only owner can change All stores rules.');
      return;
    }
    try {
      setSaving(true);
      const scopeType = scope === 'ALL' ? 'GLOBAL' : 'STORE';
      await crmIntelligenceService.updateRuleConfig(
        {
          scopeType,
          ...(scopeType === 'STORE' && numericStoreId ? { storeId: numericStoreId } : {}),
          thresholds,
          weights,
        },
        { accessToken },
      );
      notifySuccess('Lead rules saved');
      router.back();
    } catch (error) {
      notifyError(error, { title: 'Failed to save lead rules' });
    } finally {
      setSaving(false);
    }
  };

  const levelFor = (val: number, min: number, max: number) => {
    const ratio = (val - min) / Math.max(max - min, 1);
    if (ratio >= 0.66) return { label: 'High', pct: 80 };
    if (ratio >= 0.33) return { label: 'Medium', pct: 50 };
    return { label: 'Low', pct: 25 };
  };

  const cycleWeight = (key: string, min: number, max: number) => {
    if (!canEdit) return;
    const mid = Math.round((min + max) / 2);
    const cur = Number(weights[key] ?? mid);
    const ratio = (cur - min) / Math.max(max - min, 1);
    const next = ratio < 0.33 ? mid : ratio < 0.66 ? max : min;
    setWeights(prev => ({ ...prev, [key]: next }));
  };

  const cycleHotThreshold = () => {
    if (!canEdit) return;
    const next = thresholds.high >= 85 ? 65 : thresholds.high + 5;
    setThresholds(prev => ({
      ...prev,
      high: next,
      low: Math.min(prev.low, next - 20),
      medium: Math.min(prev.medium, next - 10),
    }));
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 py-3.5">
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text className="text-[16px] font-semibold text-[#5B4BFF]">Cancel</Text>
        </Pressable>
        <Text className={`text-[18px] font-extrabold ${C.ink}`}>Lead rules</Text>
        {canEdit ? (
          <Pressable disabled={saving || loading} onPress={() => void handleSave()} hitSlop={10}>
            <Text className={`text-[16px] font-extrabold ${saving || loading ? 'text-[#A59DFF]' : 'text-[#5B4BFF]'}`}>
              {saving ? 'Saving…' : 'Save'}
            </Text>
          </Pressable>
        ) : (
          <View className="w-12" />
        )}
      </View>

      {loading ? (
        <ActivityIndicator size="small" color="#5B4BFF" className="my-12" />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 40, paddingTop: 4 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Scope toggle */}
          <View className="mb-4 flex-row justify-between">
            {(['STORE', 'ALL'] as const).map(item => {
              const active = scope === item;
              return (
                <Pressable
                  key={item}
                  onPress={() => setScope(item)}
                  style={active ? undefined : C.soft}
                  className={`h-11 w-[48.5%] items-center justify-center rounded-full ${
                    active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                  }`}
                >
                  <Text className={`text-[14px] font-bold ${active ? 'text-white' : C.ink}`}>
                    {item === 'STORE' ? 'This store' : 'All stores'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Info card */}
          <View style={C.soft} className="mb-5 flex-row items-center rounded-[22px] bg-white p-4 dark:bg-gray-900">
            <View className="mr-3.5 h-10 w-10 items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50">
              <Feather name="info" size={18} color="#5B4BFF" />
            </View>
            <Text className={`flex-1 text-[13px] font-medium leading-5 ${C.muted}`}>
              Staff can only see rules. Manager and owner can change.
            </Text>
          </View>

          {/* Scoring Sliders */}
          <Text className={`mb-2.5 text-[18px] font-extrabold ${C.ink}`}>What makes a lead hot</Text>
          <View style={C.soft} className="mb-5 rounded-[24px] bg-white p-5 dark:bg-gray-900">
            {SLIDER_ROWS.map((row, idx) => {
              const val = Number(weights[row.key] ?? DEFAULT_WEIGHTS[row.key]);
              const { label, pct } = levelFor(val, row.min, row.max);
              return (
                <Pressable
                  key={row.key}
                  disabled={!canEdit}
                  onPress={() => cycleWeight(row.key, row.min, row.max)}
                  className={idx < SLIDER_ROWS.length - 1 ? 'mb-5' : ''}
                >
                  <View className="mb-2 flex-row items-center justify-between">
                    <Text className={`text-[14px] font-bold ${C.ink}`}>{row.label}</Text>
                    <Text className="text-[13px] font-bold text-[#5B4BFF]">{label}</Text>
                  </View>
                  <View className="h-2.5 justify-center rounded-full bg-[#E9E7F2] dark:bg-gray-800">
                    <View className="h-2.5 rounded-full bg-[#5B4BFF]" style={{ width: `${pct}%` }} />
                    <View
                      style={[C.soft, { left: `${pct}%`, marginLeft: -10 }]}
                      className="absolute h-5 w-5 rounded-full bg-white"
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* Time limits */}
          <Text className={`mb-2.5 text-[18px] font-extrabold ${C.ink}`}>Time limits</Text>
          <View style={C.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            <Pressable onPress={cycleHotThreshold} className="flex-row items-center justify-between px-4 py-3.5">
              <Text className={`text-[14px] ${C.muted}`}>Hot lead from score</Text>
              <Text className={`text-[14px] font-extrabold ${C.ink}`}>{thresholds.high}+</Text>
            </Pressable>
            {[
              ['First call within', opsRules?.leadResponseHours != null ? `${opsRules.leadResponseHours} hours` : '—'],
              ['Lead goes cold after', opsRules?.staleLeadHours != null ? `${opsRules.staleLeadHours} hours` : '—'],
              [
                'Follow-up late after',
                opsRules?.followUpEscalationMinutes != null ? `${opsRules.followUpEscalationMinutes} min` : '—',
              ],
              [
                'Discount answer within',
                opsRules?.discountApprovalHours != null ? `${opsRules.discountApprovalHours} hours` : '—',
              ],
            ].map(([k, v]) => (
              <View
                key={k}
                className="flex-row items-center justify-between border-t border-gray-100 px-4 py-3.5 dark:border-gray-800"
              >
                <Text className={`text-[14px] ${C.muted}`}>{k}</Text>
                <Text className={`text-[14px] font-extrabold ${C.ink}`}>{v}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
