import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { TemplateCategory } from '@/types/crm/template.types';

import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import templatesService from '@/services/crm/templates.service';
import { useCrmRouteBase } from '@/components/crm/screens/useCrmRouteBase';

const TYPES: { label: string; value: TemplateCategory }[] = [
  { label: 'Offer', value: 'MARKETING' },
  { label: 'Update', value: 'UTILITY' },
  { label: 'Login code', value: 'AUTHENTICATION' },
];

const VARIABLES = [
  { key: 'name', label: '+ Name' },
  { key: 'model', label: '+ Model' },
  { key: 'price', label: '+ Price' },
  { key: 'emi', label: '+ EMI' },
] as const;

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'gu', label: 'Gujarati' },
] as const;

const toSlug = (text: string) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || `tmpl_${Date.now().toString().slice(-6)}`;

export default function TemplateAddScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const { baseHref } = useCrmRouteBase();
  const isDark = colorScheme === 'dark';

  const [displayName, setDisplayName] = useState('');
  const [category, setCategory] = useState<TemplateCategory>('MARKETING');
  const [heading, setHeading] = useState('');
  const [body, setBody] = useState('');
  const [buttonLabel, setButtonLabel] = useState('Call store');
  const [language, setLanguage] = useState<'en' | 'gu' | 'hi'>('en');
  const [langModal, setLangModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const appendVar = (key: string) => {
    setBody(prev => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}{{${key}}}`);
  };

  const handleSave = async (submitForCheck: boolean) => {
    if (!accessToken) return;
    if (!displayName.trim() || !body.trim()) {
      notifyError('Enter template name and message.', { title: 'Missing fields' });
      return;
    }

    const vars = [...new Set([...body.matchAll(/\{\{(\w+)\}\}/g)].map(m => m[1]))];
    const slug = `${toSlug(displayName)}_${Date.now().toString().slice(-4)}`;

    try {
      setSaving(true);
      const res = await templatesService.create<any>(
        {
          bodyContent: body.trim(),
          ...(buttonLabel.trim() ? { buttons: [{ text: buttonLabel.trim(), type: 'QUICK_REPLY' as const }] } : {}),
          category,
          displayName: displayName.trim(),
          ...(heading.trim() ? { headerContent: heading.trim(), headerType: 'TEXT' as const } : {}),
          language,
          name: slug,
          type: 'WHATSAPP',
          ...(vars.length ? { variables: vars } : {}),
        },
        { accessToken },
      );
      const newId = res.data?.data?.id;
      if (submitForCheck && newId) {
        await templatesService.submitForApproval(newId, slug, { accessToken });
        notifySuccess('Sent to WhatsApp for check');
      } else {
        notifySuccess('Template saved as draft');
      }
      if (newId) {
        router.replace(`${baseHref}/templates/TemplateProfile?id=${newId}` as any);
      } else {
        router.replace(`${baseHref}/templates` as any);
      }
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to create template.' });
    } finally {
      setSaving(false);
    }
  };

  const langLabel = LANGUAGES.find(l => l.code === language)?.label || 'English';

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 py-3.5">
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text className="text-[16px] font-semibold text-[#5B4BFF]">Cancel</Text>
        </Pressable>
        <Text className={`text-[18px] font-extrabold ${C.ink}`}>New template</Text>
        <Pressable disabled={saving} onPress={() => void handleSave(false)} hitSlop={10}>
          <Text className={`text-[16px] font-extrabold ${saving ? 'text-[#A59DFF]' : 'text-[#5B4BFF]'}`}>Draft</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 110, paddingTop: 6 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Name</Text>
        <View style={C.soft} className="mb-4 h-14 justify-center rounded-[18px] bg-white px-4 dark:bg-gray-900">
          <TextInput
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="EMI offer"
            placeholderTextColor="#9A96AE"
            style={{ minWidth: 0 }}
            className={`text-[15px] font-semibold ${C.ink}`}
          />
        </View>

        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Type</Text>
        <View className="mb-4 flex-row justify-between">
          {TYPES.map(t => {
            const active = category === t.value;
            return (
              <Pressable
                key={t.value}
                onPress={() => setCategory(t.value)}
                style={active ? undefined : C.soft}
                className={`h-14 w-[31.5%] items-center justify-center rounded-[18px] bg-white dark:bg-gray-900 ${
                  active ? 'border-2 border-[#5B4BFF]' : ''
                }`}
              >
                <Text className={`text-[14px] font-bold ${C.ink}`}>{t.label}</Text>
                {active && (
                  <View className="absolute -right-1 -top-1 h-5 w-5 items-center justify-center rounded-full bg-[#5B4BFF]">
                    <Feather name="check" size={11} color="#FFFFFF" />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Heading</Text>
        <View style={C.soft} className="mb-4 h-14 justify-center rounded-[18px] bg-white px-4 dark:bg-gray-900">
          <TextInput
            value={heading}
            onChangeText={setHeading}
            placeholder="iPhone 15 on easy EMI"
            placeholderTextColor="#9A96AE"
            style={{ minWidth: 0 }}
            className={`text-[15px] font-semibold ${C.ink}`}
          />
        </View>

        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Message</Text>
        <View style={C.soft} className="mb-3 rounded-[20px] border-2 border-[#5B4BFF] bg-white p-4 dark:bg-gray-900">
          <TextInput
            multiline
            value={body}
            onChangeText={setBody}
            placeholder="Hi {{name}}, take home {{model}} from just {{emi}}/month."
            placeholderTextColor="#9A96AE"
            textAlignVertical="top"
            style={{ minHeight: 86, minWidth: 0 }}
            className={`text-[15px] font-semibold ${C.ink}`}
          />
        </View>

        {/* Insert Variable Chips */}
        <View className="mb-4 flex-row flex-wrap items-center">
          <Text className={`mr-2 text-[13px] font-semibold ${C.muted}`}>Insert:</Text>
          {VARIABLES.map(v => (
            <Pressable
              key={v.key}
              onPress={() => appendVar(v.key)}
              style={C.soft}
              className="mb-2 mr-2 rounded-full bg-white px-3.5 py-2 dark:bg-gray-900"
            >
              <Text className={`text-[13px] font-bold ${C.ink}`}>{v.label}</Text>
            </Pressable>
          ))}
        </View>

        <View className="flex-row justify-between">
          <View className="w-[48%]">
            <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Button</Text>
            <View style={C.soft} className="h-14 justify-center rounded-[18px] bg-white px-4 dark:bg-gray-900">
              <TextInput
                value={buttonLabel}
                onChangeText={setButtonLabel}
                placeholder="Call store"
                placeholderTextColor="#9A96AE"
                style={{ minWidth: 0 }}
                className={`text-[15px] font-semibold ${C.ink}`}
              />
            </View>
          </View>
          <View className="w-[48%]">
            <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Language</Text>
            <Pressable
              onPress={() => setLangModal(true)}
              style={C.soft}
              className="h-14 flex-row items-center justify-between rounded-[18px] bg-white px-4 dark:bg-gray-900"
            >
              <Text className={`text-[15px] font-semibold ${C.ink}`}>{langLabel}</Text>
              <Feather name="chevron-down" size={17} color="#5B4BFF" />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Submit Button */}
      <View className="absolute bottom-0 left-0 right-0 bg-[#F3F2F8] px-5 pb-5 pt-3 dark:bg-gray-950">
        <Pressable
          disabled={saving}
          onPress={() => void handleSave(true)}
          className="h-14 flex-row items-center justify-center rounded-full bg-[#5B4BFF]"
        >
          <Feather name="send" size={17} color="#FFFFFF" />
          <Text className="ml-2 text-[15px] font-extrabold text-white">
            {saving ? 'Submitting…' : 'Send to WhatsApp for check'}
          </Text>
        </Pressable>
      </View>

      {/* Language Picker Modal */}
      <Modal visible={langModal} transparent animationType="slide" onRequestClose={() => setLangModal(false)}>
        <View className="flex-1 justify-end bg-black/45">
          <View className="rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${C.ink}`}>Template language</Text>
              <Pressable onPress={() => setLangModal(false)}>
                <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
              </Pressable>
            </View>
            {LANGUAGES.map(l => (
              <Pressable
                key={l.code}
                onPress={() => {
                  setLanguage(l.code);
                  setLangModal(false);
                }}
                className="mb-2 flex-row items-center justify-between rounded-2xl bg-[#F6F5FA] px-4 py-3.5 dark:bg-gray-800"
              >
                <Text className={`text-[15px] font-bold ${C.ink}`}>{l.label}</Text>
                {language === l.code && <Feather name="check" size={18} color="#5B4BFF" />}
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
