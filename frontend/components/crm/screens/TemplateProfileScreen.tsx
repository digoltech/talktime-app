import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';

import type { MessageTemplate } from '@/types/crm/template.types';

import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import templatesService from '@/services/crm/templates.service';
import { useCrmRouteBase } from '@/components/crm/screens/useCrmRouteBase';

const extractVariables = (body?: string, declared?: string[]) => {
  if (Array.isArray(declared) && declared.length > 0) return declared;
  const matches = [...String(body || '').matchAll(/\{\{(\w+)\}\}/g)].map(m => m[1]);
  return [...new Set(matches)];
};

const renderHighlightedBody = (body: string, inkClass: string) => {
  const parts = body.split(/(\{\{\w+\}\})/g);
  return (
    <Text className={`mt-1.5 text-[14px] leading-6 ${inkClass}`}>
      {parts.map((part, i) => {
        const m = /^\{\{(\w+)\}\}$/.exec(part);
        if (m) {
          return (
            <Text key={i} className="rounded bg-[#EEECFF] font-bold text-[#5B4BFF]">
              {` ${m[1]} `}
            </Text>
          );
        }
        return <Text key={i}>{part}</Text>;
      })}
    </Text>
  );
};

export function TemplateProfileScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken, role } = useAuth();
  const { colorScheme } = useColorScheme();
  const { baseHref } = useCrmRouteBase();
  const isDark = colorScheme === 'dark';

  const canManage = role === 'ADMIN' || role === 'STORE_MANAGER';
  const [template, setTemplate] = useState<MessageTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [editDisplay, setEditDisplay] = useState('');
  const [editBody, setEditBody] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    async (quiet = false) => {
      if (!accessToken || !id) return;
      try {
        if (!quiet) setLoading(true);
        const res = await templatesService.getById<any>(id, { accessToken });
        const t = (res.data?.data ?? null) as MessageTemplate | null;
        setTemplate(t);
        setEditDisplay(t?.displayName || '');
        setEditBody(t?.bodyContent || '');
      } catch (error) {
        notifyError(error, { fallbackMessage: 'Failed to load template.' });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, id],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const vars = useMemo(
    () => extractVariables(template?.bodyContent, template?.variables),
    [template?.bodyContent, template?.variables],
  );

  const statusText = String(template?.whatsappStatus || 'DRAFT').toUpperCase();
  const pillStyle =
    statusText === 'APPROVED'
      ? { bg: 'bg-[#E8F8EE]', label: '• Approved', text: 'text-[#15803D]' }
      : statusText === 'PENDING_APPROVAL'
        ? { bg: 'bg-[#FDF3E3]', label: '• Waiting', text: 'text-[#B45309]' }
        : statusText === 'REJECTED'
          ? { bg: 'bg-[#FDECEC]', label: '• Rejected', text: 'text-[#D93025]' }
          : { bg: 'bg-[#F1EFF8] dark:bg-gray-800', label: 'Draft', text: 'text-[#6B6780]' };

  const handleCopy = async () => {
    if (!accessToken || !id || !template) return;
    try {
      setSaving(true);
      const copyName = `${template.name}_copy_${Date.now().toString().slice(-4)}`;
      const res = await templatesService.duplicate<any>(id, copyName, `${template.displayName} (Copy)`, {
        accessToken,
      });
      const newId = res.data?.data?.id;
      notifySuccess('Template copied');
      if (newId) router.replace(`${baseHref}/templates/TemplateProfile?id=${newId}` as any);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to copy template.' });
    } finally {
      setSaving(false);
    }
  };

  const handlePrimary = async () => {
    if (!id) return;
    if (statusText === 'DRAFT' && accessToken && template) {
      try {
        setSaving(true);
        await templatesService.submitForApproval(id, template.whatsappTemplateName || template.name, { accessToken });
        notifySuccess('Submitted to WhatsApp');
        void load(true);
      } catch (error) {
        notifyError(error, { fallbackMessage: 'Failed to submit template.' });
      } finally {
        setSaving(false);
      }
      return;
    }
    router.push(`${baseHref}/campaigns/AddCampaign?templateId=${id}` as any);
  };

  const handleSaveEdit = async () => {
    if (!accessToken || !id) return;
    if (!editDisplay.trim() || !editBody.trim()) {
      notifyError('Name and message are required.');
      return;
    }
    try {
      setSaving(true);
      await templatesService.update(
        id,
        { bodyContent: editBody.trim(), displayName: editDisplay.trim() },
        { accessToken },
      );
      notifySuccess('Template updated');
      setEditModal(false);
      void load(true);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to update template.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!accessToken || !id) return;
    try {
      await templatesService.remove(id, { accessToken });
      notifySuccess('Template deleted');
      setEditModal(false);
      router.replace(`${baseHref}/templates` as any);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to delete template.' });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <C.MoreHeader
        isDark={isDark}
        onBack={() => router.back()}
        right={
          canManage ? (
            <C.MoreCircleButton
              accessibilityLabel="Edit template"
              icon="edit-2"
              iconColor="#5B4BFF"
              isDark={isDark}
              onPress={() => setEditModal(true)}
            />
          ) : undefined
        }
        title="Template"
      />

      {loading && !template ? (
        <ActivityIndicator size="small" color="#5B4BFF" className="my-12" />
      ) : (
        <>
          <ScrollView
            contentContainerStyle={{ padding: 20, paddingBottom: 110, paddingTop: 4 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  void load(true);
                }}
              />
            }
            showsVerticalScrollIndicator={false}
          >
            {/* Title + Status row */}
            <View className="mb-4 flex-row items-center justify-between">
              <View className="mr-3 flex-1">
                <Text className={`text-[13px] font-semibold ${C.muted}`}>
                  {template?.category === 'UTILITY'
                    ? 'Update'
                    : template?.category === 'AUTHENTICATION'
                      ? 'Login code'
                      : 'Offer'}{' '}
                  · {template?.language === 'hi' ? 'Hindi' : template?.language === 'gu' ? 'Gujarati' : 'English'}
                </Text>
                <Text className={`mt-0.5 text-[24px] font-extrabold ${C.ink}`}>{template?.displayName}</Text>
              </View>
              <View className={`rounded-full px-3 py-1 ${pillStyle.bg}`}>
                <Text className={`text-[12px] font-bold ${pillStyle.text}`}>{pillStyle.label}</Text>
              </View>
            </View>

            {/* WhatsApp Sand + Green Card Preview */}
            <View className="mb-5 rounded-[24px] bg-[#EFECE6] p-4 dark:bg-gray-900">
              <View className="rounded-[18px] bg-[#E9F9E6] p-4 dark:bg-emerald-950/40">
                <Text className={`text-[15px] font-extrabold ${C.ink}`}>
                  {template?.headerContent || template?.displayName}
                </Text>
                {renderHighlightedBody(template?.bodyContent || '', C.ink)}
                <Text className={`mt-2.5 text-[11px] ${C.muted}`}>
                  {template?.footerContent || 'Reply STOP to stop offers'}
                </Text>
                <View className="mt-3 items-center border-t border-black/10 pt-2.5 dark:border-white/10">
                  <Text className="text-[14px] font-bold text-[#0284C7]">Call store</Text>
                </View>
              </View>
            </View>

            {/* Variable Examples */}
            {vars.length > 0 && (
              <View style={C.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
                {vars.map((v, idx) => (
                  <View
                    key={v}
                    className={`flex-row items-center justify-between px-4 py-3.5 ${
                      idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                    }`}
                  >
                    <Text className={`text-[14px] ${C.muted}`}>{v}</Text>
                    <Text className={`text-[14px] font-extrabold ${C.ink}`}>
                      {v === 'name'
                        ? 'Rahul'
                        : v === 'model'
                          ? 'iPhone 15'
                          : v === 'emi'
                            ? '₹3,199'
                            : v === 'price'
                              ? '₹59,900'
                              : `Sample ${v}`}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          {/* Bottom Bar */}
          <View className="absolute bottom-0 left-0 right-0 flex-row justify-between bg-[#F3F2F8] px-5 pb-5 pt-3 dark:bg-gray-950">
            <Pressable
              disabled={saving}
              onPress={() => void handleCopy()}
              style={C.soft}
              className="w-[48.5%] items-center justify-center rounded-full bg-white py-3.5 dark:bg-gray-900"
            >
              <Text className={`text-[15px] font-extrabold ${C.ink}`}>Copy</Text>
            </Pressable>
            <Pressable
              disabled={saving}
              onPress={() => void handlePrimary()}
              className="w-[48.5%] items-center justify-center rounded-full bg-[#5B4BFF] py-3.5"
            >
              <Text className="text-[15px] font-extrabold text-white">
                {statusText === 'DRAFT' ? 'Send for check' : 'Use in campaign'}
              </Text>
            </Pressable>
          </View>
        </>
      )}

      {/* Edit Modal */}
      <Modal visible={editModal} transparent animationType="slide" onRequestClose={() => setEditModal(false)}>
        <View className="flex-1 justify-end bg-black/45">
          <View className="rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${C.ink}`}>Edit template</Text>
              <Pressable onPress={() => setEditModal(false)}>
                <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
              </Pressable>
            </View>
            <Text className={`mb-1.5 text-[12px] font-bold ${C.muted}`}>Display name</Text>
            <TextInput
              value={editDisplay}
              onChangeText={setEditDisplay}
              style={{ minWidth: 0 }}
              className={`mb-3 h-12 rounded-2xl bg-[#F6F5FA] px-4 text-[14px] dark:bg-gray-800 ${C.ink}`}
            />
            <Text className={`mb-1.5 text-[12px] font-bold ${C.muted}`}>Message body</Text>
            <TextInput
              multiline
              value={editBody}
              onChangeText={setEditBody}
              style={{ minHeight: 100, minWidth: 0 }}
              textAlignVertical="top"
              className={`mb-4 rounded-2xl bg-[#F6F5FA] p-3 text-[14px] dark:bg-gray-800 ${C.ink}`}
            />
            <Pressable
              disabled={saving}
              onPress={() => void handleSaveEdit()}
              className="mb-2.5 h-12 items-center justify-center rounded-full bg-[#5B4BFF]"
            >
              <Text className="text-[15px] font-extrabold text-white">{saving ? 'Saving…' : 'Save changes'}</Text>
            </Pressable>
            <Pressable onPress={() => void handleDelete()} className="h-11 items-center justify-center">
              <Text className="text-[14px] font-bold text-[#D93025]">Delete template</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
