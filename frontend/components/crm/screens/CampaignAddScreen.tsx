import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { MessageTemplate } from '@/types/crm/template.types';
import type { CampaignFilter, CampaignSegmentRecommendation } from '@/types/crm/campaign.types';

import { useAuth } from '@/context/AuthContext';
import { Dropdown } from '@/components/ui/Dropdown';
import { notifyError, notifySuccess } from '@/lib/toast';
import { FilterBuilder } from '@/components/crm/FilterBuilder';
import campaignsService from '@/services/crm/campaigns.service';
import templatesService from '@/services/crm/templates.service';
import { scheduleAfterRender } from '@/utils/scheduleAfterRender';
import crmIntelligenceService from '@/services/crm/intelligence.service';
import { useCrmRouteBase } from '@/components/crm/screens/useCrmRouteBase';
import { formatUploadProgress, uploadFileToSupabaseStorage } from '@/lib/supabaseStorage';

const isValidHttpUrl = (value: string) => {
  if (!value.trim()) return true;

  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export default function CampaignAddScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { baseHref } = useCrmRouteBase();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [errors, setErrors] = useState<{ imageUrl?: string; message?: string; title?: string }>({});
  const [recommendedSegments, setRecommendedSegments] = useState<CampaignSegmentRecommendation[]>([]);
  const [selectedPreset, setSelectedPreset] = useState<CampaignFilter | null>(null);
  const [activeFilter, setActiveFilter] = useState<CampaignFilter | null>(null);
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [selectedTemplateLabel, setSelectedTemplateLabel] = useState('');

  const templateOptions = useMemo(() => {
    const labels: string[] = [];
    const labelToId = new Map<string, number>();
    templates.forEach(template => {
      const label = `${template.displayName} [#${template.id}]${
        template.whatsappStatus === 'APPROVED' ? ' (Preapproved)' : ' (Custom)'
      }`;
      labels.push(label);
      labelToId.set(label, template.id);
    });
    return { labels, labelToId };
  }, [templates]);

  const selectedTemplateId = selectedTemplateLabel ? templateOptions.labelToId.get(selectedTemplateLabel) : undefined;

  useEffect(() => {
    if (!accessToken) return;

    const loadTemplates = async () => {
      setLoadingTemplates(true);
      try {
        const [allRes, approvedRes] = await Promise.all([
          templatesService.list<any>({ limit: 200, page: 1, type: 'WHATSAPP' }, { accessToken }),
          templatesService.approved<any>({ accessToken }),
        ]);

        const listed = (allRes.data?.data || []) as MessageTemplate[];
        const approved = (approvedRes.data?.data || []) as MessageTemplate[];
        const approvedIds = new Set(approved.map(item => item.id));
        const merged = listed.map(item => ({
          ...item,
          whatsappStatus: approvedIds.has(item.id) ? 'APPROVED' : item.whatsappStatus,
        }));
        setTemplates(merged);
      } catch (error) {
        setTemplates([]);
        notifyError(error, { title: 'Failed to load templates' });
      } finally {
        setLoadingTemplates(false);
      }
    };

    void loadTemplates();
  }, [accessToken]);

  useEffect(() => {
    return scheduleAfterRender(() => {
      if (!selectedTemplateId) return;
      const selectedTemplate = templates.find(template => template.id === selectedTemplateId);
      if (!selectedTemplate) return;

      setTitle(selectedTemplate.displayName || selectedTemplate.name || '');
      setMessage(selectedTemplate.bodyContent || '');
      setImageUrl(selectedTemplate.mediaUrl || '');
      setErrors(prev => ({ ...prev, imageUrl: undefined, message: undefined, title: undefined }));
    });
  }, [selectedTemplateId, templates]);

  const validate = () => {
    const next: { imageUrl?: string; message?: string; title?: string } = {};
    if (!title.trim()) next.title = 'Title is required';
    if (!message.trim()) next.message = 'Message is required';
    if (!isValidHttpUrl(imageUrl)) next.imageUrl = 'Enter a valid image URL';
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
      const createPayload = {
        message,
        ...(imageUrl.trim() ? { mediaType: 'IMAGE' as const, mediaUrl: imageUrl.trim() } : {}),
        ...(selectedTemplateId ? { templateId: selectedTemplateId } : {}),
        title,
      };
      const res = await campaignsService.create<any>(createPayload, { accessToken });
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

  const uploadPickedImage = async (fromCamera: boolean) => {
    try {
      setUploadingImage(true);
      setUploadProgress(0);
      const permission = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== 'granted') {
        notifyError(
          fromCamera
            ? 'Camera access is required to take photos.'
            : 'Media library access is required to upload images.',
          { title: 'Permission needed' },
        );
        return;
      }
      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.85 })
        : await ImagePicker.launchImageLibraryAsync({
            allowsMultipleSelection: false,
            mediaTypes: 'images',
            quality: 0.85,
          });

      if (result.canceled || !result.assets[0]) {
        return;
      }

      const asset = result.assets[0];
      const uploaded = await uploadFileToSupabaseStorage({
        accessToken,
        bucket: 'campaign-media',
        fileName: asset.fileName,
        fileNamePrefix: 'campaign',
        fileSize: asset.fileSize,
        folder: 'crm/campaigns',
        localUri: asset.uri,
        mimeType: asset.mimeType || 'image/jpeg',
        onProgress: ({ progress }) => setUploadProgress(progress),
      });

      setImageUrl(uploaded.publicUrl);
      setErrors(prev => ({ ...prev, imageUrl: undefined }));
      notifySuccess('Campaign image uploaded');
    } catch (error) {
      notifyError(error, { title: 'Failed to upload image' });
    } finally {
      setUploadingImage(false);
      setUploadProgress(null);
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
            Use an existing template or write a custom message. New custom campaign content is saved as a reusable
            template automatically.
          </Text>
          <Dropdown
            options={['Create Custom Content', ...templateOptions.labels]}
            placeholder={loadingTemplates ? 'Loading templates...' : 'Select Template (optional)'}
            selectedValue={selectedTemplateLabel || 'Create Custom Content'}
            onSelect={value => {
              const nextValue = String(value);
              if (nextValue === 'Create Custom Content') {
                setSelectedTemplateLabel('');
                return;
              }
              setSelectedTemplateLabel(nextValue);
            }}
          />
          <TextInput
            value={title}
            onChangeText={text => {
              setTitle(text);
              if (selectedTemplateLabel) setSelectedTemplateLabel('');
              if (errors.title) setErrors(prev => ({ ...prev, title: undefined }));
            }}
            placeholder="Campaign title"
            placeholderTextColor="#9CA3AF"
            className={`mb-4 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border ${
              errors.title ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'
            }`}
          />
          {!!errors.title && <Text className="text-xs text-rose-500 mt-1 mb-3">{errors.title}</Text>}
          <TextInput
            value={message}
            onChangeText={text => {
              setMessage(text);
              if (selectedTemplateLabel) setSelectedTemplateLabel('');
              if (errors.message) setErrors(prev => ({ ...prev, message: undefined }));
            }}
            placeholder="Campaign message"
            placeholderTextColor="#9CA3AF"
            multiline
            className={`mb-4 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border min-h-[120px] ${
              errors.message ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'
            }`}
          />
          {!!errors.message && <Text className="text-xs text-rose-500 mt-1">{errors.message}</Text>}
          <View className="mt-4 flex-row">
            <Pressable
              onPress={() => void uploadPickedImage(true)}
              disabled={uploadingImage}
              className="mr-2 flex-1 rounded-lg bg-sky-100 px-4 py-3 dark:bg-sky-900/30"
            >
              <Text className="text-center text-xs font-semibold text-sky-700 dark:text-sky-300">
                {uploadingImage ? formatUploadProgress(uploadProgress) : 'Take Photo'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void uploadPickedImage(false)}
              disabled={uploadingImage}
              className="flex-1 rounded-lg bg-emerald-100 px-4 py-3 dark:bg-emerald-900/30"
            >
              <Text className="text-center text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {uploadingImage ? formatUploadProgress(uploadProgress) : 'Upload Image'}
              </Text>
            </Pressable>
          </View>
          <TextInput
            value={imageUrl}
            onChangeText={text => {
              setImageUrl(text);
              if (errors.imageUrl) setErrors(prev => ({ ...prev, imageUrl: undefined }));
            }}
            placeholder="Image URL (optional)"
            placeholderTextColor="#9CA3AF"
            autoCapitalize="none"
            autoCorrect={false}
            className={`mt-4 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border ${
              errors.imageUrl ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'
            }`}
          />
          {!!errors.imageUrl && <Text className="text-xs text-rose-500 mt-1">{errors.imageUrl}</Text>}
          {!!imageUrl.trim() && isValidHttpUrl(imageUrl) && (
            <View className="mt-3 overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700">
              <Image source={{ uri: imageUrl.trim() }} resizeMode="cover" style={{ height: 160, width: '100%' }} />
            </View>
          )}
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
                  Reach {segment.estimatedReach} • Conv {segment.recentConversionRate}% • Confidence{' '}
                  {segment.confidence}%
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
