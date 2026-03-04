import { MaterialIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { CampaignFilter, CampaignSegmentRecommendation } from '@/types/crm/campaign.types';

import { useAuth } from '@/context/AuthContext';
import { FilterBuilder } from '@/components/crm/FilterBuilder';
import { useCrmRouteBase } from '@/components/crm/screens/useCrmRouteBase';
import { notifyError, notifySuccess } from '@/lib/toast';
import campaignsService from '@/services/crm/campaigns.service';
import crmIntelligenceService from '@/services/crm/intelligence.service';

export default function CampaignAddScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { baseHref } = useCrmRouteBase();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [errors, setErrors] = useState<{ message?: string; title?: string }>({});
  const [recommendedSegments, setRecommendedSegments] = useState<CampaignSegmentRecommendation[]>([]);
  const [selectedPreset, setSelectedPreset] = useState<CampaignFilter | null>(null);
  const [activeFilter, setActiveFilter] = useState<CampaignFilter | null>(null);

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
      const campaignId = res.data?.data?.id;
      if (campaignId && activeFilter) {
        await campaignsService.addFilteredRecipients(campaignId, { filter: activeFilter }, { accessToken });
      }
      notifySuccess('Campaign created');
      router.replace(`${baseHref}/campaigns/CampaignProfile?id=${campaignId}` as any);
    } catch (error) {
      notifyError(error, { title: 'Failed to create campaign' });
    } finally {
      setCreating(false);
    }
  };

  const previewFilter = async (filter: CampaignFilter) => {
    if (!accessToken) return;
    try {
      setActiveFilter(filter);
      const res = await campaignsService.previewFilter<any>(filter, 1, 20, { accessToken });
      setPreviewCount(res.data?.pagination?.total || res.data?.data?.length || 0);
      notifySuccess('Preview generated');
    } catch (error) {
      notifyError(error, { title: 'Failed to preview filter' });
    }
  };

  const loadRecommendations = async () => {
    if (!accessToken) return;
    try {
      const res = await crmIntelligenceService.previewCampaignRecommendations<any>(
        { campaignContext: { message, title } },
        { accessToken },
      );
      setRecommendedSegments((res.data?.data?.topSegments || []) as CampaignSegmentRecommendation[]);
    } catch (error) {
      notifyError(error, { title: 'Failed to load recommendations' });
      setRecommendedSegments([]);
    }
  };

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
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
          <FilterBuilder onApply={previewFilter} selectedPreset={selectedPreset} submitLabel="Preview Recipients" />
          {previewCount !== null && (
            <View className="mt-3 bg-gray-100 dark:bg-gray-800 rounded-lg px-3 py-2 border border-gray-200 dark:border-gray-700">
              <Text className="text-sm text-gray-700 dark:text-gray-200">Estimated recipients: {previewCount}</Text>
            </View>
          )}
          {!!activeFilter && (
            <Text className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              The selected audience filter will be attached automatically when you create this campaign.
            </Text>
          )}
        </View>

        <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-sm font-semibold text-gray-900 dark:text-white">Recommended Segments</Text>
            <Pressable onPress={loadRecommendations}>
              <Text className="text-xs font-semibold text-violet-600">Refresh</Text>
            </Pressable>
          </View>
          {recommendedSegments.length === 0 ? (
            <Text className="text-xs text-gray-500 dark:text-gray-400">
              Load recommendations to get top 3 targeting suggestions.
            </Text>
          ) : (
            recommendedSegments.map(segment => (
              <Pressable
                key={segment.segmentName}
                onPress={() => {
                  setSelectedPreset(segment.criteria);
                  void previewFilter(segment.criteria);
                }}
                className="mb-2 p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800"
              >
                <Text className="text-sm font-semibold text-gray-900 dark:text-white">{segment.segmentName}</Text>
                <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Reach {segment.estimatedReach} • Conv {segment.recentConversionRate}% • Confidence {segment.confidence}%
                </Text>
                <Text className="text-xs text-gray-600 dark:text-gray-300 mt-1">{segment.recommendedUseCase}</Text>
              </Pressable>
            ))
          )}
        </View>

        <Pressable onPress={create} disabled={creating} className="bg-violet-600 rounded-lg py-3">
          <Text className="text-center text-white font-semibold">{creating ? 'Creating...' : 'Create Campaign'}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
