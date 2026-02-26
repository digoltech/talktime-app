import { MaterialIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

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
  const [errors, setErrors] = useState<{ body?: string; displayName?: string; name?: string }>({});

  const validate = () => {
    const next: { body?: string; displayName?: string; name?: string } = {};
    if (!name.trim()) next.name = 'Template name is required';
    if (name && !/^[a-z0-9_]+$/.test(name)) next.name = 'Use lowercase letters, numbers, and underscores only';
    if (!displayName.trim()) next.displayName = 'Display name is required';
    if (!body.trim()) next.body = 'Body content is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const create = async () => {
    if (!accessToken) return;
    if (!validate()) {
      notifyError('Please fix highlighted fields', { title: 'Validation error' });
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
      router.replace(`/(tabs)/crm/templates/TemplateProfile?id=${res.data?.data?.id}` as any);
    } catch (error) {
      notifyError(error, { title: 'Failed to create template' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="Create Template" description="Create WhatsApp template draft" showBackButton />
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
          <View className="flex-row items-center mb-2">
            <View className="w-9 h-9 rounded-full bg-violet-100 dark:bg-violet-900/30 items-center justify-center mr-3">
              <MaterialIcons name="article" size={18} color="#6D00D9" />
            </View>
            <Text className="text-sm font-semibold text-gray-900 dark:text-white">Template Setup</Text>
          </View>
          <Text className="text-xs text-gray-500 dark:text-gray-400">
            Use lowercase underscores for internal name to pass WhatsApp naming rules.
          </Text>
        </View>

        <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
          <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Template Content</Text>
          <TextInput
            value={name}
            onChangeText={text => {
              setName(text);
              if (errors.name) setErrors(prev => ({ ...prev, name: undefined }));
            }}
            placeholder="name (lowercase_with_underscores)"
            placeholderTextColor="#9CA3AF"
            className={`bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border ${errors.name ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'}`}
          />
          {!!errors.name && <Text className="text-xs text-rose-500 mt-1 mb-3">{errors.name}</Text>}
          <TextInput
            value={displayName}
            onChangeText={text => {
              setDisplayName(text);
              if (errors.displayName) setErrors(prev => ({ ...prev, displayName: undefined }));
            }}
            placeholder="Display name"
            placeholderTextColor="#9CA3AF"
            className={`bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border ${errors.displayName ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'}`}
          />
          {!!errors.displayName && <Text className="text-xs text-rose-500 mt-1 mb-3">{errors.displayName}</Text>}
          <TextInput
            value={body}
            onChangeText={text => {
              setBody(text);
              if (errors.body) setErrors(prev => ({ ...prev, body: undefined }));
            }}
            placeholder="Body content"
            placeholderTextColor="#9CA3AF"
            multiline
            className={`bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border min-h-[120px] ${errors.body ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'}`}
          />
          {!!errors.body && <Text className="text-xs text-rose-500 mt-1">{errors.body}</Text>}
        </View>

        <Pressable onPress={create} disabled={saving} className="bg-violet-600 rounded-lg py-3">
          <Text className="text-center text-white font-semibold">{saving ? 'Creating...' : 'Create Template'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
