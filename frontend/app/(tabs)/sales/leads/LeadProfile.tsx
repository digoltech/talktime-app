import { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { Lead, LeadIntelligence } from '@/types/crm/lead.types';

import { useAuth } from '@/context/AuthContext';
import leadsService from '@/services/crm/leads.service';
import { notifyError, notifySuccess } from '@/lib/toast';
import { CommonHeader } from '@/components/common/CommonHeader';

const statuses = ['PENDING', 'INTERESTED', 'NEGOTIATION', 'WON', 'LOST'];

export default function LeadProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken } = useAuth();
  const [lead, setLead] = useState<Lead | null>(null);
  const [intelligence, setIntelligence] = useState<LeadIntelligence | null>(null);
  const [status, setStatus] = useState('PENDING');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpNote, setFollowUpNote] = useState('');
  const [actingRecommendationId, setActingRecommendationId] = useState<number | null>(null);

  const load = async () => {
    if (!accessToken || !id) return;
    try {
      const res = await leadsService.getById<any>(id, { accessToken });
      setLead((res.data?.data || null) as Lead | null);
      setStatus((res.data?.data?.status || 'PENDING') as string);
      const intelligenceRes = await leadsService.getIntelligence<any>(id, { accessToken });
      setIntelligence((intelligenceRes.data?.data || null) as LeadIntelligence | null);
    } catch (error) {
      notifyError(error, { title: 'Failed to load lead' });
    }
  };

  useEffect(() => {
    load();
  }, [id, accessToken]);

  const updateStatus = async () => {
    if (!accessToken || !id) return;
    try {
      await leadsService.updateStatus(id, status, { accessToken });
      notifySuccess('Lead status updated');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to update status' });
    }
  };

  const schedule = async () => {
    if (!accessToken || !id || !followUpDate) return;
    try {
      await leadsService.updateFollowUp(id, { followUpDate, note: followUpNote || undefined }, { accessToken });
      notifySuccess('Follow-up scheduled');
      setFollowUpNote('');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to schedule follow-up' });
    }
  };

  const recomputeScore = async () => {
    if (!accessToken || !id) return;
    try {
      await leadsService.recomputeScore(id, { accessToken });
      notifySuccess('Lead score updated');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to recompute score' });
    }
  };

  const actRecommendation = async (action: 'CREATE_TASK' | 'DISMISS') => {
    if (!accessToken || !id || !intelligence?.latestRecommendation) return;

    setActingRecommendationId(intelligence.latestRecommendation.id);
    try {
      await leadsService.recommendationAct(
        id,
        intelligence.latestRecommendation.id,
        {
          action,
          note:
            action === 'CREATE_TASK'
              ? 'Created from sales lead intelligence panel'
              : 'Dismissed in sales lead profile',
        },
        { accessToken }
      );
      notifySuccess(action === 'CREATE_TASK' ? 'Task created from recommendation' : 'Recommendation dismissed');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to apply recommendation' });
    } finally {
      setActingRecommendationId(null);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="Lead Profile" description="Update lead status and follow-up" />
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        {!lead ? (
          <Text className="text-gray-600 dark:text-gray-300">Loading lead...</Text>
        ) : (
          <>
            <View className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-lg font-semibold text-gray-900 dark:text-white">
                {lead.customer?.name || `Lead #${lead.id}`}
              </Text>
              <Text className="text-sm text-gray-600 dark:text-gray-300 mt-1">{lead.customer?.phoneNumber}</Text>
              <Text className="text-sm text-gray-600 dark:text-gray-300 mt-2">
                {[lead.brand, lead.model, lead.color].filter(Boolean).join(' • ')}
              </Text>
              <View className="mt-2">
                <Text className="text-xs px-2 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 self-start">
                  Score {intelligence?.lead?.leadScore ?? lead.leadScore ?? 0}
                </Text>
              </View>
              {!!lead.preferredPaymentMethod && (
                <Text className="text-sm text-violet-700 dark:text-violet-300 mt-1">
                  Preferred Payment: {lead.preferredPaymentMethod}
                  {!!lead.preferredPaymentBank ? ` (${lead.preferredPaymentBank})` : ''}
                </Text>
              )}
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-sm font-semibold text-gray-900 dark:text-white">CRM Intelligence</Text>
                <Pressable onPress={recomputeScore}>
                  <Text className="text-xs font-semibold text-violet-600">Recompute</Text>
                </Pressable>
              </View>
              {!!intelligence?.latestRecommendation ? (
                <>
                  <Text className="text-sm text-gray-700 dark:text-gray-300">
                    Next Action: {intelligence.latestRecommendation.recommendedAction}
                  </Text>
                  <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Confidence {intelligence.latestRecommendation.confidence}% • Priority {intelligence.latestRecommendation.priority}
                  </Text>
                </>
              ) : (
                <Text className="text-xs text-gray-500 dark:text-gray-400">No recommendation generated yet.</Text>
              )}

              {!!intelligence?.snapshots?.[0]?.reasonCodes?.length && (
                <View className="mt-3">
                  <Text className="text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">Top Reasons</Text>
                  {intelligence.snapshots[0].reasonCodes.slice(0, 4).map(code => (
                    <Text key={code} className="text-[11px] text-gray-500 dark:text-gray-400">
                      • {code}
                    </Text>
                  ))}
                </View>
              )}

              {!!intelligence?.latestRecommendation && intelligence.latestRecommendation.status === 'OPEN' && (
                <View className="flex-row mt-3">
                  <Pressable
                    onPress={() => actRecommendation('CREATE_TASK')}
                    disabled={actingRecommendationId === intelligence.latestRecommendation?.id}
                    className="flex-1 bg-violet-600 rounded-lg py-2 mr-2"
                  >
                    <Text className="text-center text-white text-xs font-semibold">
                      {actingRecommendationId === intelligence.latestRecommendation?.id ? 'Working...' : 'Create Task'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => actRecommendation('DISMISS')}
                    disabled={actingRecommendationId === intelligence.latestRecommendation?.id}
                    className="flex-1 bg-gray-200 dark:bg-gray-800 rounded-lg py-2"
                  >
                    <Text className="text-center text-gray-800 dark:text-gray-200 text-xs font-semibold">Dismiss</Text>
                  </Pressable>
                </View>
              )}
            </View>

            <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Status</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
              <View className="flex-row">
                {statuses.map(s => (
                  <Pressable
                    key={s}
                    onPress={() => setStatus(s)}
                    className={`mr-2 px-3 py-2 rounded-lg ${status === s ? 'bg-violet-600' : 'bg-gray-200 dark:bg-gray-800'}`}
                  >
                    <Text
                      className={`${status === s ? 'text-white' : 'text-gray-800 dark:text-gray-200'} text-xs font-semibold`}
                    >
                      {s}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <Pressable onPress={updateStatus} className="bg-violet-600 rounded-lg py-3 mb-5">
              <Text className="text-center text-white font-semibold">Update Status</Text>
            </Pressable>

            <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Schedule Follow-up</Text>
            <TextInput
              value={followUpDate}
              onChangeText={setFollowUpDate}
              placeholder="ISO datetime (e.g. 2026-03-01T10:00:00.000Z)"
              placeholderTextColor="#9CA3AF"
              className="bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-800"
            />
            <TextInput
              value={followUpNote}
              onChangeText={setFollowUpNote}
              placeholder="Note"
              placeholderTextColor="#9CA3AF"
              className="bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-800"
            />
            <Pressable onPress={schedule} className="bg-emerald-600 rounded-lg py-3 mb-5">
              <Text className="text-center text-white font-semibold">Schedule</Text>
            </Pressable>

            {!!lead.followUps?.length && (
              <View>
                <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Recent Follow-ups</Text>
                {lead.followUps.map(f => (
                  <View
                    key={f.id}
                    className="bg-white dark:bg-gray-900 rounded-lg p-3 border border-gray-200 dark:border-gray-800 mb-2"
                  >
                    <Text className="text-xs text-gray-700 dark:text-gray-300">
                      {new Date(f.followUpDate).toLocaleString()}
                    </Text>
                    <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">{f.status}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
