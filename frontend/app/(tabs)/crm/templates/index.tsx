import { useEffect, useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { MessageTemplate } from '@/types/crm/template.types';

import { DEFAULT_WHATSAPP_TEMPLATES } from '@/constants/defaultTemplates';
import { notifyError, notifySuccess } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import { TemplateCard } from '@/components/crm/TemplateCard';
import { CrmEmptyState } from '@/components/crm/CrmEmptyState';
import { CommonHeader } from '@/components/common/CommonHeader';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import templatesService from '@/services/crm/templates.service';

export default function TemplatesScreen() {
  const router = useRouter();
  const { accessToken, role } = useAuth();
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingDefaults, setAddingDefaults] = useState(false);

  const allowed = role === 'ADMIN' || role === 'STORE_MANAGER';

  const load = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await templatesService.list<any>({}, { accessToken });
      setTemplates((res.data?.data || []) as MessageTemplate[]);
    } catch (error) {
      notifyError(error, { title: 'Failed to load templates' });
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (allowed) load();
  }, [accessToken, role]);

  const addDefaultTemplates = async () => {
    if (!accessToken || addingDefaults) return;
    const existingNames = new Set(templates.map(template => template.name.toLowerCase()));
    const missingTemplates = DEFAULT_WHATSAPP_TEMPLATES.filter(
      template => !existingNames.has(template.name.toLowerCase()),
    );

    if (!missingTemplates.length) {
      notifySuccess('Default templates already added');
      return;
    }

    setAddingDefaults(true);
    let createdCount = 0;
    let failedCount = 0;

    for (const template of missingTemplates) {
      try {
        await templatesService.create(template, { accessToken });
        createdCount += 1;
      } catch {
        failedCount += 1;
      }
    }

    await load();
    setAddingDefaults(false);

    if (createdCount > 0) {
      notifySuccess(
        `${createdCount} default template${createdCount > 1 ? 's' : ''} added`,
        failedCount > 0 ? `${failedCount} failed to create` : undefined,
      );
      return;
    }

    notifyError('Failed to add default templates', { title: 'Template setup failed' });
  };

  if (!allowed) return <Redirect href={'/(tabs)/crm' as any} />;

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="Templates" description="Manage message templates" />
      <View className="px-4 pb-3">
        <Pressable
          className="bg-violet-600 px-4 py-3 rounded-lg"
          onPress={() => router.push('/(tabs)/crm/templates/AddTemplate' as any)}
        >
          <Text className="text-white font-semibold">Create Template</Text>
        </Pressable>
        <Pressable
          className={`mt-2 px-4 py-3 rounded-lg border ${
            addingDefaults ? 'bg-gray-200 border-gray-300' : 'bg-white border-violet-300'
          }`}
          onPress={addDefaultTemplates}
          disabled={addingDefaults}
        >
          <Text className={`font-semibold ${addingDefaults ? 'text-gray-600' : 'text-violet-700'}`}>
            {addingDefaults ? 'Adding Defaults...' : 'Use Default Templates'}
          </Text>
        </Pressable>
      </View>
      {loading ? (
        <View className="px-4">
          <ListSkeleton rows={5} />
        </View>
      ) : (
        <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
          {templates.length === 0 ? (
            <CrmEmptyState
              icon="article"
              title="No Templates Yet"
              description="Create a template to reuse approved messaging quickly."
              actionLabel="Create Template"
              onAction={() => router.push('/(tabs)/crm/templates/AddTemplate' as any)}
            />
          ) : (
            templates.map(item => (
              <TemplateCard
                key={item.id}
                item={item}
                onPress={() => router.push(`/(tabs)/crm/templates/TemplateProfile?id=${item.id}` as any)}
              />
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
