import { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, Text, View } from 'react-native';

import type { Campaign, CampaignFilter } from '@/types/crm/campaign.types';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { FilterBuilder } from '@/components/crm/FilterBuilder';
import { CommonHeader } from '@/components/common/CommonHeader';
import campaignsService from '@/services/crm/campaigns.service';
import { Button } from '@/components/ui/Button';

export default function CampaignProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken } = useAuth();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [adding, setAdding] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

  const load = async () => {
    if (!accessToken || !id) return;
    try {
      const res = await campaignsService.getById<any>(id, { accessToken });
      setCampaign((res.data?.data?.campaign || null) as Campaign | null);
      setLastUpdatedAt(new Date());
    } catch (error) {
      notifyError(error, { title: 'Failed to load campaign' });
    }
  };

  useEffect(() => {
    load();
  }, [id, accessToken]);

  useEffect(() => {
    if (campaign?.status !== 'SENDING') {
      return;
    }

    const timer = setInterval(() => {
      void load();
    }, 3000);

    return () => clearInterval(timer);
  }, [campaign?.status, id, accessToken]);

  const addFiltered = async (filter: CampaignFilter) => {
    if (!accessToken || !id) return;
    setAdding(true);
    try {
      await campaignsService.addFilteredRecipients(id, { filter }, { accessToken });
      notifySuccess('Recipients added');
      load();
    } catch (error) {
      notifyError(error, { title: 'Failed to add recipients' });
    } finally {
      setAdding(false);
    }
  };

  const send = async (whatsapp: boolean) => {
    if (!accessToken || !id) return;
    try {
      if (whatsapp) {
        await campaignsService.sendWhatsApp(id, { accessToken });
      } else {
        await campaignsService.send(id, { accessToken });
      }
      notifySuccess(
        whatsapp
          ? 'WhatsApp queue started. Delivery updates are running in simulated mode.'
          : 'Campaign sent'
      );
      load();
    } catch (error) {
      notifyError(error, { title: 'Failed to send campaign' });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="Campaign Profile" description="Manage recipients and send" />
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        {!campaign ? (
          <Text className="text-gray-600 dark:text-gray-300">Loading campaign...</Text>
        ) : (
          <>
            <View className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-lg font-semibold text-gray-900 dark:text-white">{campaign.title}</Text>
              <Text className="text-sm text-gray-600 dark:text-gray-300 mt-1">{campaign.message}</Text>
              <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">Status: {campaign.status}</Text>
            </View>

            <View className="flex-row mb-4">
              <View className="mr-2 flex-1">
                <Button title="Send" icon="send" variant="primary" size="small" onPress={() => send(false)} />
              </View>
              <View className="flex-1">
                <Button
                  title="Send WhatsApp"
                  icon="comment"
                  variant="success"
                  size="small"
                  onPress={() => send(true)}
                />
              </View>
            </View>

            <View className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 mb-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <View className="flex-row items-start">
                <MaterialIcons name="bolt" size={16} color="#047857" />
                <Text className="flex-1 ml-2 text-xs leading-5 text-emerald-800 dark:text-emerald-200">
                  WhatsApp delivery is simulated right now. Queueing still records activity and updates
                  sent, delivered, read, and failed counts automatically.
                </Text>
              </View>
              {campaign.status === 'SENDING' && (
                <View className="flex-row items-start mt-2">
                  <MaterialIcons name="sync" size={16} color="#0369A1" />
                  <View className="ml-2 flex-1">
                    <Text className="text-xs leading-5 text-sky-800 dark:text-sky-200">
                      This campaign is actively progressing through simulated delivery states.
                    </Text>
                    <View className="mt-2 flex-row items-center justify-between">
                      <View className="flex-row items-center">
                        <View className="mr-2 h-2 w-2 rounded-full bg-emerald-500" />
                        <Text className="mr-3 text-[11px] text-emerald-700 dark:text-emerald-300">Auto-refreshing</Text>
                        <Text className="text-[11px] text-sky-700 dark:text-sky-300">
                          Last updated: {lastUpdatedAt ? lastUpdatedAt.toLocaleTimeString() : 'Waiting...'}
                        </Text>
                      </View>
                      <Button title="Refresh" variant="outline" size="small" onPress={() => void load()} />
                    </View>
                  </View>
                </View>
              )}
            </View>

            <FilterBuilder onApply={addFiltered} loading={adding} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
