import { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, Text, TextInput, View } from 'react-native';

import type { MessageTemplate } from '@/types/crm/template.types';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { CommonHeader } from '@/components/common/CommonHeader';
import templatesService from '@/services/crm/templates.service';
import { Button } from '@/components/ui/Button';

export default function TemplateProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken } = useAuth();
  const [template, setTemplate] = useState<MessageTemplate | null>(null);
  const [waName, setWaName] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

  const load = async () => {
    if (!accessToken || !id) return;
    try {
      const res = await templatesService.getById<any>(id, { accessToken });
      setTemplate((res.data?.data || null) as MessageTemplate | null);
      setWaName((res.data?.data?.whatsappTemplateName || '') as string);
      setLastUpdatedAt(new Date());
    } catch (error) {
      notifyError(error, { title: 'Failed to load template' });
    }
  };

  useEffect(() => {
    load();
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

  const submit = async () => {
    if (!accessToken || !id || !waName) return;
    try {
      await templatesService.submitForApproval(id, waName, { accessToken });
      notifySuccess('Submitted for approval. Simulated approval will complete shortly.');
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
        {!template ? (
          <Text className="text-gray-600 dark:text-gray-300">Loading template...</Text>
        ) : (
          <>
            <View className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-lg font-semibold text-gray-900 dark:text-white">{template.displayName}</Text>
              <Text className="text-sm text-gray-600 dark:text-gray-300 mt-1">{template.name}</Text>
              <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">Status: {template.whatsappStatus}</Text>
            </View>

            <TextInput
              value={waName}
              onChangeText={setWaName}
              placeholder="WhatsApp template name"
              placeholderTextColor="#9CA3AF"
              className="bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-800"
            />
            <View className="flex-row items-start rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 mb-3 dark:border-amber-900/50 dark:bg-amber-950/30">
              <MaterialIcons name="auto-awesome" size={16} color="#B45309" />
              <Text className="flex-1 ml-2 text-xs leading-5 text-amber-800 dark:text-amber-200">
                WhatsApp approval is simulated right now. The template will briefly remain pending, then
                auto-approve after a short delay.
              </Text>
            </View>
            {template.whatsappStatus === 'PENDING_APPROVAL' && (
              <View className="flex-row items-start rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 mb-3 dark:border-sky-900/50 dark:bg-sky-950/30">
                <MaterialIcons name="hourglass-top" size={16} color="#0369A1" />
                <View className="ml-2 flex-1">
                  <Text className="text-xs leading-5 text-sky-800 dark:text-sky-200">
                    Approval is queued. This screen checks again automatically every few seconds.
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
            <Button title="Submit for Approval" variant="primary" size="small" onPress={submit} style={{ marginBottom: 12 }} />

            <Button title="Preview" variant="success" size="small" onPress={preview} style={{ marginBottom: 12 }} />

            {!!previewText && (
              <View className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800">
                <Text className="text-sm text-gray-700 dark:text-gray-300">{previewText}</Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
