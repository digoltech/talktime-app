import { useState } from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, TextInput } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { CommonHeader } from '@/components/common/CommonHeader';
import templatesService from '@/services/crm/templates.service';

export default function AddTemplateScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [name, setName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);

  const create = async () => {
    if (!accessToken) return;
    if (!name || !displayName || !body) {
      notifyError('Name, display name and body content are required', { title: 'Validation error' });
      return;
    }
    setSaving(true);
    try {
      const res = await templatesService.create<any>(
        {
          bodyContent: body,
          category: 'MARKETING',
          displayName,
          name,
          type: 'WHATSAPP',
        },
        { accessToken },
      );
      notifySuccess('Template created');
      router.replace(`/(tabs)/sales/templates/TemplateProfile?id=${res.data?.data?.id}` as any);
    } catch (error) {
      notifyError(error, { title: 'Failed to create template' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="Create Template" description="Create WhatsApp template draft" />
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="name (lowercase_with_underscores)"
          placeholderTextColor="#9CA3AF"
          className="bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-800"
        />
        <TextInput
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="Display name"
          placeholderTextColor="#9CA3AF"
          className="bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-3 border border-gray-200 dark:border-gray-800"
        />
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder="Body content"
          placeholderTextColor="#9CA3AF"
          multiline
          className="bg-white dark:bg-gray-900 text-gray-900 dark:text-white rounded-lg px-4 py-3 mb-4 border border-gray-200 dark:border-gray-800 min-h-[120px]"
        />

        <Pressable onPress={create} disabled={saving} className="bg-violet-600 rounded-lg py-3">
          <Text className="text-center text-white font-semibold">{saving ? 'Creating...' : 'Create Template'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
