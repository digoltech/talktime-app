import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { Campaign, CampaignFilter } from '@/types/crm/campaign.types';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { FilterBuilder } from '@/components/crm/FilterBuilder';
import campaignsService from '@/services/crm/campaigns.service';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { DeleteConfirmationModal } from '@/components/common/DeleteConfirmationModal';

export default function CampaignProfileScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken } = useAuth();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

  const load = async () => {
    if (!accessToken || !id) return;
    setLoading(true);
    try {
      const res = await campaignsService.getById<any>(id, { accessToken });
      const c = (res.data?.data?.campaign || null) as Campaign | null;
      setCampaign(c);
      setTitle(c?.title || '');
      setMessage(c?.message || '');
    } catch (error) {
      notifyError(error, { title: 'Failed to load campaign' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id, accessToken]);

  const save = async () => {
    if (!accessToken || !id) return;
    if (!title.trim() || !message.trim()) {
      notifyError('Title and message are required', { title: 'Validation error' });
      return;
    }
    setSaving(true);
    try {
      await campaignsService.update(id, { message, title }, { accessToken });
      notifySuccess('Campaign updated');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to update campaign' });
    } finally {
      setSaving(false);
    }
  };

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
      notifySuccess(whatsapp ? 'WhatsApp queue started' : 'Campaign sent');
      load();
    } catch (error) {
      notifyError(error, { title: 'Failed to send campaign' });
    }
  };

  const remove = () => {
    if (!accessToken || !id) return;
    setDeleteModalVisible(true);
  };

  const confirmRemove = async () => {
    if (!accessToken || !id) return;
    try {
      await campaignsService.remove(id, { accessToken });
      notifySuccess('Campaign deleted');
      setDeleteModalVisible(false);
      router.replace('/(tabs)/crm/campaigns' as any);
    } catch (error) {
      notifyError(error, { title: 'Failed to delete campaign' });
    }
  };

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        {loading ? (
          <ListSkeleton rows={6} />
        ) : !campaign ? (
          <Text className="text-gray-600 dark:text-gray-300">Campaign not found.</Text>
        ) : (
          <>
            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <View className="flex-row items-start justify-between">
                <View className="flex-row items-center flex-1">
                  <View className="w-10 h-10 rounded-full bg-violet-100 dark:bg-violet-900/30 items-center justify-center mr-3">
                    <MaterialIcons name="record-voice-over" size={20} color="#6D00D9" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-lg font-semibold text-gray-900 dark:text-white">{campaign.title}</Text>
                    <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Campaign #{campaign.id}</Text>
                  </View>
                </View>
                <Text className="text-xs px-2 py-1 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-800 dark:text-violet-300">
                  {campaign.status}
                </Text>
              </View>
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Edit Campaign</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Campaign title"
                placeholderTextColor="#9CA3AF"
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
              />
              <TextInput
                value={message}
                onChangeText={setMessage}
                placeholder="Campaign message"
                placeholderTextColor="#9CA3AF"
                multiline
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border border-gray-200 dark:border-gray-700 min-h-[100px]"
              />
              <View className="flex-row mt-3">
                <Pressable onPress={save} className="flex-1 bg-violet-600 rounded-lg py-3 mr-2" disabled={saving}>
                  <Text className="text-center text-white font-semibold">{saving ? 'Saving...' : 'Save'}</Text>
                </Pressable>
                <Pressable onPress={remove} className="bg-rose-600 rounded-lg py-3 px-4">
                  <Text className="text-center text-white font-semibold">Delete</Text>
                </Pressable>
              </View>
            </View>

            <View className="flex-row mb-4">
              <View className="flex-1 mr-2 bg-white dark:bg-gray-900 rounded-xl p-3 border border-gray-200 dark:border-gray-800">
                <Text className="text-xs text-gray-500 dark:text-gray-400">Recipients</Text>
                <Text className="text-2xl font-bold text-gray-900 dark:text-white">
                  {campaign._count?.recipients ?? campaign.sentToCount ?? 0}
                </Text>
              </View>
              <View className="flex-1 mr-2 bg-white dark:bg-gray-900 rounded-xl p-3 border border-gray-200 dark:border-gray-800">
                <Text className="text-xs text-gray-500 dark:text-gray-400">Delivered</Text>
                <Text className="text-2xl font-bold text-gray-900 dark:text-white">{campaign.deliveredCount ?? 0}</Text>
              </View>
              <View className="flex-1 bg-white dark:bg-gray-900 rounded-xl p-3 border border-gray-200 dark:border-gray-800">
                <Text className="text-xs text-gray-500 dark:text-gray-400">Failed</Text>
                <Text className="text-2xl font-bold text-gray-900 dark:text-white">{campaign.failedCount ?? 0}</Text>
              </View>
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Actions</Text>
              <View className="flex-row">
                <Pressable
                  onPress={() => send(false)}
                  className="flex-1 bg-violet-600 rounded-lg py-3 mr-2 flex-row items-center justify-center"
                >
                  <MaterialIcons name="send" size={16} color="#fff" />
                  <Text className="text-white text-sm font-semibold ml-2">Send</Text>
                </Pressable>
                <Pressable
                  onPress={() => send(true)}
                  className="flex-1 bg-emerald-600 rounded-lg py-3 flex-row items-center justify-center"
                >
                  <MaterialIcons name="chat" size={16} color="#fff" />
                  <Text className="text-white text-sm font-semibold ml-2">Send WhatsApp</Text>
                </Pressable>
              </View>
            </View>

            <FilterBuilder onApply={addFiltered} loading={adding} />
          </>
        )}
      </ScrollView>
      <DeleteConfirmationModal
        visible={deleteModalVisible}
        title="Confirm Campaign Deletion"
        message="Are you sure you want to delete this campaign? This action is irreversible."
        onCancel={() => setDeleteModalVisible(false)}
        onConfirm={confirmRemove}
      />
    </View>
  );
}
