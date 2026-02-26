import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { Lead } from '@/types/crm/lead.types';

import { useAuth } from '@/context/AuthContext';
import leadsService from '@/services/crm/leads.service';
import { notifyError, notifySuccess } from '@/lib/toast';
import { CommonHeader } from '@/components/common/CommonHeader';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';

const statuses = ['PENDING', 'INTERESTED', 'NEGOTIATION', 'WON', 'LOST'];

export default function LeadProfileScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken } = useAuth();
  const [lead, setLead] = useState<Lead | null>(null);
  const [status, setStatus] = useState('PENDING');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpNote, setFollowUpNote] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!accessToken || !id) return;
    setLoading(true);
    try {
      const res = await leadsService.getById<any>(id, { accessToken });
      setLead((res.data?.data || null) as Lead | null);
      setStatus((res.data?.data?.status || 'PENDING') as string);
    } catch (error) {
      notifyError(error, { title: 'Failed to load lead' });
    } finally {
      setLoading(false);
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

  const deleteLead = () => {
    if (!accessToken || !id) return;
    Alert.alert('Delete Lead', 'This will remove the lead permanently from active CRM flow.', [
      { style: 'cancel', text: 'Cancel' },
      {
        style: 'destructive',
        text: 'Delete',
        onPress: async () => {
          try {
            await leadsService.remove(id, { accessToken });
            notifySuccess('Lead deleted');
            router.replace('/(tabs)/crm/leads' as any);
          } catch (error) {
            notifyError(error, { title: 'Failed to delete lead' });
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="Lead Profile" description="Update lead status and follow-up" showBackButton />
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        {loading ? (
          <ListSkeleton rows={6} />
        ) : !lead ? (
          <Text className="text-gray-600 dark:text-gray-300">Lead not found.</Text>
        ) : (
          <>
            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <View className="flex-row items-start justify-between">
                <View className="flex-row items-center flex-1">
                  <View className="w-10 h-10 rounded-full bg-violet-100 dark:bg-violet-900/30 items-center justify-center mr-3">
                    <MaterialIcons name="person-search" size={20} color="#6D00D9" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-lg font-semibold text-gray-900 dark:text-white">
                      {lead.customer?.name || `Lead #${lead.id}`}
                    </Text>
                    <Text className="text-sm text-gray-600 dark:text-gray-300 mt-0.5">
                      {lead.customer?.phoneNumber || 'No phone'}
                    </Text>
                  </View>
                </View>
                <Text className="text-xs px-2 py-1 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300">
                  {lead.status}
                </Text>
              </View>

              <Text className="text-sm text-gray-600 dark:text-gray-300 mt-3">
                {[lead.brand, lead.model, lead.color].filter(Boolean).join(' • ') || 'General inquiry'}
              </Text>
              {!!lead.preferredPaymentMethod && (
                <Text className="text-sm text-violet-700 dark:text-violet-300 mt-1">
                  Preferred Payment: {lead.preferredPaymentMethod}
                  {!!lead.preferredPaymentBank ? ` (${lead.preferredPaymentBank})` : ''}
                </Text>
              )}
              <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                Lead ID #{lead.id} • Updated {new Date(lead.updatedAt).toLocaleString()}
              </Text>
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Update Status</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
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
              <View className="flex-row">
                <Pressable onPress={updateStatus} className="flex-1 bg-violet-600 rounded-lg py-3 mr-2">
                  <Text className="text-center text-white font-semibold">Save Status</Text>
                </Pressable>
                <Pressable onPress={deleteLead} className="bg-rose-600 rounded-lg py-3 px-4">
                  <Text className="text-center text-white font-semibold">Delete</Text>
                </Pressable>
              </View>
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-5">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Schedule Follow-up</Text>
              <TextInput
                value={followUpDate}
                onChangeText={setFollowUpDate}
                placeholder="ISO datetime (e.g. 2026-03-01T10:00:00.000Z)"
                placeholderTextColor="#9CA3AF"
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
              />
              <TextInput
                value={followUpNote}
                onChangeText={setFollowUpNote}
                placeholder="Optional note"
                placeholderTextColor="#9CA3AF"
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
              />
              <Pressable onPress={schedule} className="bg-emerald-600 rounded-lg py-3">
                <Text className="text-center text-white font-semibold">Schedule</Text>
              </Pressable>
            </View>

            {!!lead.followUps?.length && (
              <View className="mb-4">
                <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Recent Follow-ups</Text>
                {lead.followUps.map(f => (
                  <View
                    key={f.id}
                    className="bg-white dark:bg-gray-900 rounded-xl p-3 border border-gray-200 dark:border-gray-800 mb-2"
                  >
                    <View className="flex-row items-center justify-between">
                      <Text className="text-xs text-gray-700 dark:text-gray-300">
                        {new Date(f.followUpDate).toLocaleString()}
                      </Text>
                      <Text className="text-[10px] px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                        {f.status}
                      </Text>
                    </View>
                    {!!f.note && <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">{f.note}</Text>}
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
