import { MaterialIcons } from '@expo/vector-icons';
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
  const [errors, setErrors] = useState<{ message?: string; title?: string }>({});

  const validate = () => {
    const next: { message?: string; title?: string } = {};
    if (!title.trim()) next.title = 'Title is required';
    if (!message.trim()) next.message = 'Message is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const create = async () => {
    if (!accessToken) return;
    if (!validate()) {
      notifyError('Please fix highlighted fields', { title: 'Validation error' });
      return;
    }

    setCreating(true);
    try {
      const res = await campaignsService.create<any>({ message, title }, { accessToken });
      notifySuccess('Campaign created');
      router.replace(`/(tabs)/crm/campaigns/CampaignProfile?id=${res.data?.data?.id}` as any);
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
      <CommonHeader title="Create Campaign" description="Draft and target recipients" showBackButton />
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
          <View className="flex-row items-center mb-2">
            <View className="w-9 h-9 rounded-full bg-violet-100 dark:bg-violet-900/30 items-center justify-center mr-3">
              <MaterialIcons name="record-voice-over" size={18} color="#6D00D9" />
            </View>
            <Text className="text-sm font-semibold text-gray-900 dark:text-white">Campaign Content</Text>
          </View>
          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-3">
            Keep message concise and clear before selecting recipients.
          </Text>
          <TextInput
            value={title}
            onChangeText={text => {
              setTitle(text);
              if (errors.title) setErrors(prev => ({ ...prev, title: undefined }));
            }}
            placeholder="Campaign title"
            placeholderTextColor="#9CA3AF"
            className={`bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border ${errors.title ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'}`}
          />
          {!!errors.title && <Text className="text-xs text-rose-500 mt-1 mb-3">{errors.title}</Text>}
          <TextInput
            value={message}
            onChangeText={text => {
              setMessage(text);
              if (errors.message) setErrors(prev => ({ ...prev, message: undefined }));
            }}
            placeholder="Campaign message"
            placeholderTextColor="#9CA3AF"
            multiline
            className={`bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border min-h-[120px] ${errors.message ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'}`}
          />
          {!!errors.message && <Text className="text-xs text-rose-500 mt-1">{errors.message}</Text>}
        </View>

        <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
          <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Recipient Targeting</Text>
          <FilterBuilder onApply={previewFilter} />
          {previewCount !== null && (
            <View className="mt-3 bg-gray-100 dark:bg-gray-800 rounded-lg px-3 py-2 border border-gray-200 dark:border-gray-700">
              <Text className="text-sm text-gray-700 dark:text-gray-200">Estimated recipients: {previewCount}</Text>
            </View>
          )}
        </View>

        <Pressable onPress={create} disabled={creating} className="bg-violet-600 rounded-lg py-3">
          <Text className="text-center text-white font-semibold">{creating ? 'Creating...' : 'Create Campaign'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
