import { useState } from 'react';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { MaterialIcons } from '@expo/vector-icons';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import templatesService from '@/services/crm/templates.service';
import { DEFAULT_WHATSAPP_TEMPLATES } from '@/constants/defaultTemplates';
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

export default function TemplateAddScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { baseHref } = useCrmRouteBase();
  const [name, setName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<'PREAPPROVED' | 'CUSTOM'>('PREAPPROVED');
  const [errors, setErrors] = useState<{ body?: string; displayName?: string; imageUrl?: string; name?: string }>({});

  const validate = () => {
    const next: { body?: string; displayName?: string; imageUrl?: string; name?: string } = {};
    if (!name.trim()) next.name = 'Template name is required';
    if (name && !/^[a-z0-9_]+$/.test(name)) next.name = 'Use lowercase letters, numbers, and underscores only';
    if (!displayName.trim()) next.displayName = 'Display name is required';
    if (!body.trim()) next.body = 'Body content is required';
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
    setSaving(true);
    try {
      const res = await templatesService.create<any>(
        {
          bodyContent: body,
          category: 'MARKETING',
          displayName,
          ...(imageUrl.trim()
            ? {
                headerType: 'IMAGE' as const,
                mediaType: 'image' as const,
                mediaUrl: imageUrl.trim(),
              }
            : {}),
          name,
          type: 'WHATSAPP',
        },
        { accessToken },
      );
      notifySuccess('Template created');
      router.replace(`${baseHref}/templates/TemplateProfile?id=${res.data?.data?.id}` as any);
    } catch (error) {
      notifyError(error, { title: 'Failed to create template' });
    } finally {
      setSaving(false);
    }
  };

  const createFromPreset = async (preset: (typeof DEFAULT_WHATSAPP_TEMPLATES)[number]) => {
    if (!accessToken) return;
    if (!isValidHttpUrl(imageUrl)) {
      setErrors(prev => ({ ...prev, imageUrl: 'Enter a valid image URL' }));
      notifyError('Please fix highlighted fields', { title: 'Validation error' });
      return;
    }
    setSaving(true);
    try {
      const uniqueName = `${preset.name}_${new Date().getTime().toString().slice(-6)}`;
      const res = await templatesService.create<any>(
        {
          ...preset,
          ...(imageUrl.trim()
            ? {
                headerType: 'IMAGE' as const,
                mediaType: 'image' as const,
                mediaUrl: imageUrl.trim(),
              }
            : {}),
          name: uniqueName,
        },
        { accessToken },
      );
      const templateId = res.data?.data?.id;
      if (templateId) {
        await templatesService.submitForApproval(templateId, uniqueName, { accessToken });
      }
      notifySuccess('Preapproved template added');
      router.replace(`${baseHref}/templates/TemplateProfile?id=${templateId}` as any);
    } catch (error) {
      notifyError(error, { title: 'Failed to add preapproved template' });
    } finally {
      setSaving(false);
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
        bucket: 'template-media',
        fileName: asset.fileName,
        fileNamePrefix: 'template',
        fileSize: asset.fileSize,
        folder: 'crm/templates',
        localUri: asset.uri,
        mimeType: asset.mimeType || 'image/jpeg',
        onProgress: ({ progress }) => setUploadProgress(progress),
      });

      setImageUrl(uploaded.publicUrl);
      setErrors(prev => ({ ...prev, imageUrl: undefined }));
      notifySuccess('Template image uploaded');
    } catch (error) {
      notifyError(error, { title: 'Failed to upload image' });
    } finally {
      setUploadingImage(false);
      setUploadProgress(null);
    }
  };

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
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

        <View className="mb-4 flex-row rounded-2xl border border-gray-200 bg-white p-2 dark:border-gray-800 dark:bg-gray-900">
          <Pressable
            onPress={() => setMode('PREAPPROVED')}
            className={`mr-2 flex-1 rounded-xl px-3 py-3 ${
              mode === 'PREAPPROVED' ? 'bg-violet-600' : 'bg-gray-100 dark:bg-gray-800'
            }`}
          >
            <Text
              className={`text-center text-sm font-semibold ${
                mode === 'PREAPPROVED' ? 'text-white' : 'text-gray-800 dark:text-gray-200'
              }`}
            >
              Preapproved Templates
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('CUSTOM')}
            className={`flex-1 rounded-xl px-3 py-3 ${
              mode === 'CUSTOM' ? 'bg-violet-600' : 'bg-gray-100 dark:bg-gray-800'
            }`}
          >
            <Text
              className={`text-center text-sm font-semibold ${
                mode === 'CUSTOM' ? 'text-white' : 'text-gray-800 dark:text-gray-200'
              }`}
            >
              Custom Templates
            </Text>
          </Pressable>
        </View>

        {mode === 'PREAPPROVED' ? (
          <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
            <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
              Choose a Preapproved Template
            </Text>
            <Text className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              These starter templates are created and immediately submitted for simulated approval.
            </Text>
            {DEFAULT_WHATSAPP_TEMPLATES.map(preset => (
              <View
                key={preset.name}
                className="mb-3 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800"
              >
                <Text className="text-sm font-semibold text-gray-900 dark:text-white">{preset.displayName}</Text>
                <Text className="mt-1 text-xs font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-300">
                  {preset.category}
                </Text>
                <Text className="mt-2 text-xs text-gray-600 dark:text-gray-300">{preset.bodyContent}</Text>
                <Pressable
                  onPress={() => void createFromPreset(preset)}
                  disabled={saving}
                  className="mt-3 rounded-lg bg-violet-600 px-4 py-2"
                >
                  <Text className="text-center text-xs font-semibold text-white">
                    {saving ? 'Adding...' : 'Use This Template'}
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : (
          <>
            <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Custom Template Content</Text>
              <TextInput
                value={name}
                onChangeText={text => {
                  setName(text);
                  if (errors.name) setErrors(prev => ({ ...prev, name: undefined }));
                }}
                placeholder="name (lowercase_with_underscores)"
                placeholderTextColor="#9CA3AF"
                className={`bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border ${
                  errors.name ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'
                }`}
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
                className={`bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border ${
                  errors.displayName ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'
                }`}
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
                className={`bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg px-4 py-3 border min-h-[120px] ${
                  errors.body ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'
                }`}
              />
              {!!errors.body && <Text className="text-xs text-rose-500 mt-1">{errors.body}</Text>}
            </View>

            <Pressable onPress={create} disabled={saving} className="bg-violet-600 rounded-lg py-3">
              <Text className="text-center text-white font-semibold">
                {saving ? 'Creating...' : 'Create Custom Template'}
              </Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}
