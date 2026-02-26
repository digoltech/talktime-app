import { useEffect, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { FollowUp, FollowUpSummary } from '@/types/crm/followup.types';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { FollowUpCard } from '@/components/crm/FollowUpCard';
import { CrmEmptyState } from '@/components/crm/CrmEmptyState';
import { CommonHeader } from '@/components/common/CommonHeader';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import followUpsService from '@/services/crm/followUps.service';

type Bucket = 'assigned' | 'today' | 'overdue' | 'missed';

export default function FollowUpsScreen() {
  const { accessToken } = useAuth();
  const [bucket, setBucket] = useState<Bucket>('assigned');
  const [items, setItems] = useState<FollowUp[]>([]);
  const [summary, setSummary] = useState<FollowUpSummary | null>(null);
  const [rescheduleId, setRescheduleId] = useState<number | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const [summaryRes, bucketRes] = await Promise.all([
        followUpsService.summary<any>({ accessToken }),
        bucket === 'assigned'
          ? followUpsService.list<any>({}, { accessToken })
          : bucket === 'today'
            ? followUpsService.today<any>({ accessToken })
            : bucket === 'overdue'
              ? followUpsService.overdue<any>({ accessToken })
              : followUpsService.missed<any>({ accessToken }),
      ]);

      setSummary((summaryRes.data?.data || null) as FollowUpSummary | null);
      setItems((bucketRes.data?.data?.followUps || []) as FollowUp[]);
    } catch (error) {
      notifyError(error, { title: 'Failed to load follow-ups' });
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [accessToken, bucket]);

  const markDone = async (id: number) => {
    if (!accessToken) return;
    try {
      await followUpsService.markDone(id, { accessToken });
      notifySuccess('Follow-up marked done');
      load();
    } catch (error) {
      notifyError(error, { title: 'Failed to mark done' });
    }
  };

  const applyReschedule = async () => {
    if (!accessToken || !rescheduleId || !rescheduleDate) return;
    try {
      await followUpsService.reschedule(rescheduleId, { followUpDate: rescheduleDate }, { accessToken });
      notifySuccess('Follow-up rescheduled');
      setRescheduleId(null);
      setRescheduleDate('');
      load();
    } catch (error) {
      notifyError(error, { title: 'Failed to reschedule' });
    }
  };

  const tabs = useMemo(
    () => [
      { id: 'assigned', label: 'Assigned' },
      { id: 'today', label: 'Today' },
      { id: 'overdue', label: 'Overdue' },
      { id: 'missed', label: 'Missed' },
    ],
    [],
  );

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="Follow-ups" description="Manage follow-up queues" />

      {summary && (
        <View className="px-4 pb-2">
          <Text className="text-xs text-gray-600 dark:text-gray-300">
            Pending: {summary.pending} • Missed: {summary.missed} • Completed: {summary.completed}
          </Text>
        </View>
      )}

      <ScrollView className="px-4 mb-3" showsHorizontalScrollIndicator={false}>
        <View className="flex-row justify-center bg-white dark:bg-gray-900 rounded-lg">
          {tabs.map(t => (
            <Pressable
              key={t.id}
              onPress={() => setBucket(t.id as Bucket)}
              className={`mr-2 px-4 py-4 rounded-lg ${bucket === t.id ? 'bg-violet-600' : 'bg-gray-200 dark:bg-gray-800'}`}
            >
              <Text
                className={`${bucket === t.id ? 'text-white' : 'text-gray-800 dark:text-gray-200'} text-xs font-semibold`}
              >
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {rescheduleId && (
        <View className="mx-4 mb-3 bg-white dark:bg-gray-900 rounded-lg p-3 border border-gray-200 dark:border-gray-800">
          <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Reschedule #{rescheduleId}</Text>
          <TextInput
            value={rescheduleDate}
            onChangeText={setRescheduleDate}
            placeholder="ISO datetime"
            placeholderTextColor="#9CA3AF"
            className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-3 py-2 mb-2"
          />
          <Pressable onPress={applyReschedule} className="bg-emerald-600 rounded-lg py-2">
            <Text className="text-center text-white text-sm font-semibold">Apply</Text>
          </Pressable>
        </View>
      )}

      {loading ? (
        <View className="px-4">
          <ListSkeleton rows={5} />
        </View>
      ) : (
        <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
          {items.length === 0 ? (
            <CrmEmptyState
              icon="event-note"
              title="No Follow-ups"
              description="This queue is clear right now. Switch tabs or schedule a follow-up from a lead."
            />
          ) : (
            items.map(item => (
              <FollowUpCard
                key={item.id}
                item={item}
                onDone={() => markDone(item.id)}
                onReschedule={() => setRescheduleId(item.id)}
              />
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
