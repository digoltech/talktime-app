import { useState } from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { CampaignFilter } from '@/types/crm/campaign.types';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { FilterBuilder } from '@/components/crm/FilterBuilder';
import { CommonHeader } from '@/components/common/CommonHeader';
import campaignsService from '@/services/crm/campaigns.service';

export default function AddCampaignScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);
  const [previewCount, setPreviewCount] = useState<number | null>(null);

  const create = async () => {
    if (!accessToken) return;
    if (!title || !message) {
      notifyError('Title and message are required', { title: 'Validation error' });
      return;
    }

    setCreating(true);
    try {
      const res = await campaignsService.create<any>({ message, title }, { accessToken });
      notifySuccess('Campaign created');
      router.replace(`/(tabs)/sales/campaigns/CampaignProfile?id=${res.data?.data?.id}` as any);
    } catch (error) {
      notifyError(error, { title: 'Failed to create campaign' });
    } finally {
      setCreating(false);
    }
  };

  const previewFilter = async (filter: CampaignFilter) => {
    if (!accessToken) return;
    try {
      const res = await campaignsService.previewFilter<any>(filter, 1, 20, { accessToken });
      setPreviewCount(res.data?.pagination?.total || res.data?.data?.length || 0);
      notifySuccess('Preview generated');
    } catch (error) {
      notifyError(error, { title: 'Failed to preview filter' });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="Create Campaign" description="Draft and target recipients" />
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Campaign title"
          placeholderTextColor="#9CA3AF"
          className="bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-800"
        />
        <TextInput
          value={message}
          onChangeText={setMessage}
          placeholder="Campaign message"
          placeholderTextColor="#9CA3AF"
          multiline
          className="bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-4 border border-gray-200 dark:border-gray-800 min-h-[120px]"
        />

        <FilterBuilder onApply={previewFilter} />
        {previewCount !== null && (
          <View className="mt-3 mb-4">
            <Text className="text-sm text-gray-700 dark:text-gray-200">Estimated recipients: {previewCount}</Text>
          </View>
        )}

        <Pressable onPress={create} disabled={creating} className="bg-violet-600 rounded-lg py-3">
          <Text className="text-center text-white font-semibold">{creating ? 'Creating...' : 'Create Campaign'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
