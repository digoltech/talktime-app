import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { MessageTemplate } from '@/types/crm/template.types';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { CommonHeader } from '@/components/common/CommonHeader';
import templatesService from '@/services/crm/templates.service';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';

export default function TemplateProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken } = useAuth();
  const [template, setTemplate] = useState<MessageTemplate | null>(null);
  const [waName, setWaName] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!accessToken || !id) return;
    setLoading(true);
    try {
      const res = await templatesService.getById<any>(id, { accessToken });
      setTemplate((res.data?.data || null) as MessageTemplate | null);
      setWaName((res.data?.data?.whatsappTemplateName || '') as string);
    } catch (error) {
      notifyError(error, { title: 'Failed to load template' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id, accessToken]);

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
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="Template Profile" description="Preview and approval workflow" />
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
    </SafeAreaView>
  );
}
