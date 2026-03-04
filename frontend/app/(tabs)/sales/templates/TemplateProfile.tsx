import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text, TextInput, View } from 'react-native';

import type { MessageTemplate } from '@/types/crm/template.types';

import { useAuth } from '@/context/AuthContext';
import { DeleteConfirmationModal } from '@/components/common/DeleteConfirmationModal';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { notifyError, notifySuccess } from '@/lib/toast';
import templatesService from '@/services/crm/templates.service';
import { Button } from '@/components/ui/Button';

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
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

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
      setLastUpdatedAt(new Date());
    } catch (error) {
      notifyError(error, { title: 'Failed to load template' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [id, accessToken]);

  useEffect(() => {
    if (template?.whatsappStatus !== 'PENDING_APPROVAL') {
      return;
    }

    const timer = setInterval(() => {
      void load();
    }, 3000);

    return () => clearInterval(timer);
  }, [template?.whatsappStatus, id, accessToken]);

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
      notifySuccess('Submitted for approval. Simulated approval will complete shortly.');
      void load();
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
      router.replace('/(tabs)/sales/templates' as any);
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
                <View className="flex-1 mr-2">
                  <Button
                    title={saving ? 'Saving...' : 'Save'}
                    variant="primary"
                    size="small"
                    onPress={save}
                    loading={saving}
                    disabled={saving}
                  />
                </View>
                <View style={{ width: 120 }}>
                  <Button title="Delete" variant="danger" size="small" onPress={remove} />
                </View>
              </View>
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-2">WhatsApp Approval</Text>
              <View className="flex-row items-start rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 mb-3 dark:border-amber-900/50 dark:bg-amber-950/30">
                <MaterialIcons name="auto-awesome" size={16} color="#B45309" />
                <Text className="flex-1 ml-2 text-xs leading-5 text-amber-800 dark:text-amber-200">
                  WhatsApp approval is currently simulated. After submission, this template will briefly show as
                  pending, then auto-approve in a few seconds.
                </Text>
              </View>
              {template.whatsappStatus === 'PENDING_APPROVAL' && (
                <View className="flex-row items-start rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 mb-3 dark:border-sky-900/50 dark:bg-sky-950/30">
                  <MaterialIcons name="hourglass-top" size={16} color="#0369A1" />
                  <View className="ml-2 flex-1">
                    <Text className="text-xs leading-5 text-sky-800 dark:text-sky-200">
                      Approval has been queued. This screen checks again automatically every few seconds.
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
              <TextInput
                value={waName}
                onChangeText={setWaName}
                placeholder="WhatsApp template name"
                placeholderTextColor="#9CA3AF"
                className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-700"
              />
              <Button title="Submit for Approval" variant="primary" size="small" onPress={submit} />
            </View>

            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Preview</Text>
              <Button title="Generate Preview" variant="success" size="small" onPress={preview} style={{ marginBottom: 12 }} />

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
