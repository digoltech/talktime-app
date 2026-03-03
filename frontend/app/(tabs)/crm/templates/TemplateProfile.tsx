import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { MessageTemplate } from '@/types/crm/template.types';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import templatesService from '@/services/crm/templates.service';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { DeleteConfirmationModal } from '@/components/common/DeleteConfirmationModal';

export default function TemplateProfileScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken } = useAuth();
  const [template, setTemplate] = useState<MessageTemplate | null>(null);
  const [waName, setWaName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bodyContent, setBodyContent] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

  const load = async () => {
    if (!accessToken || !id) return;
    setLoading(true);
    try {
      const res = await templatesService.getById<any>(id, { accessToken });
      const t = (res.data?.data || null) as MessageTemplate | null;
      setTemplate(t);
      setWaName((t?.whatsappTemplateName || '') as string);
      setDisplayName(t?.displayName || '');
      setBodyContent(t?.bodyContent || '');
    } catch (error) {
      notifyError(error, { title: 'Failed to load template' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id, accessToken]);

  const save = async () => {
    if (!accessToken || !id) return;
    if (!displayName.trim() || !bodyContent.trim()) {
      notifyError('Display name and body content are required', { title: 'Validation error' });
      return;
    }
    setSaving(true);
    try {
      await templatesService.update(id, { bodyContent, displayName }, { accessToken });
      notifySuccess('Template updated');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to update template' });
    } finally {
      setSaving(false);
    }
  };

  const submit = async () => {
    if (!accessToken || !id || !waName) return;
    try {
      await templatesService.submitForApproval(id, waName, { accessToken });
      notifySuccess('Submitted for approval');
      load();
    } catch (error) {
      notifyError(error, { title: 'Failed to submit template' });
    }
  };

  const remove = () => {
    if (!accessToken || !id) return;
    setDeleteModalVisible(true);
  };

  const confirmRemove = async () => {
    if (!accessToken || !id) return;
    try {
      await templatesService.remove(id, { accessToken });
      notifySuccess('Template deleted');
      setDeleteModalVisible(false);
      router.replace('/(tabs)/crm/templates' as any);
    } catch (error) {
      notifyError(error, { title: 'Failed to delete template' });
    }
  };

  const preview = async () => {
    if (!accessToken || !id) return;
    try {
      const res = await templatesService.preview<any>(id, {}, { accessToken });
      setPreviewText((res.data?.data?.preview?.body || 'No preview') as string);
    } catch (error) {
      notifyError(error, { title: 'Failed to preview template' });
    }
  };

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        {loading ? (
          <ListSkeleton rows={6} />
        ) : !template ? (
          <Text className="text-gray-600 dark:text-gray-300">Template not found.</Text>
        ) : (
          <>
            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <View className="flex-row items-start justify-between">
                <View className="flex-row items-center flex-1">
                  <View className="w-10 h-10 rounded-full bg-violet-100 dark:bg-violet-900/30 items-center justify-center mr-3">
                    <MaterialIcons name="article" size={20} color="#6D00D9" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-lg font-semibold text-gray-900 dark:text-white">{template.displayName}</Text>
                    <Text className="text-sm text-gray-600 dark:text-gray-300 mt-0.5">{template.name}</Text>
                  </View>
                </View>
                <Text className="text-xs px-2 py-1 rounded-full bg-sky-100 dark:bg-sky-900/30 text-sky-800 dark:text-sky-300">
                  {template.whatsappStatus}
                </Text>
              </View>
              <Text className="text-xs text-gray-500 dark:text-gray-400 mt-3">
                {template.category} • {template.type}
              </Text>
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Edit Template</Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Display name"
                placeholderTextColor="#9CA3AF"
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
              />
              <TextInput
                value={bodyContent}
                onChangeText={setBodyContent}
                placeholder="Body content"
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

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">WhatsApp Approval</Text>
              <TextInput
                value={waName}
                onChangeText={setWaName}
                placeholder="WhatsApp template name"
                placeholderTextColor="#9CA3AF"
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
              />
              <Pressable onPress={submit} className="bg-violet-600 rounded-lg py-3">
                <Text className="text-center text-white font-semibold">Submit for Approval</Text>
              </Pressable>
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Preview</Text>
              <Pressable onPress={preview} className="bg-emerald-600 rounded-lg py-3 mb-3">
                <Text className="text-center text-white font-semibold">Generate Preview</Text>
              </Pressable>

              {!!previewText && (
                <View className="bg-gray-100 dark:bg-gray-800 rounded-xl p-3 border border-gray-200 dark:border-gray-700">
                  <Text className="text-sm text-gray-700 dark:text-gray-300">{previewText}</Text>
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>
      <DeleteConfirmationModal
        visible={deleteModalVisible}
        title="Confirm Template Deletion"
        message="Are you sure you want to delete this template? This action is irreversible."
        onCancel={() => setDeleteModalVisible(false)}
        onConfirm={confirmRemove}
      />
    </View>
  );
}
