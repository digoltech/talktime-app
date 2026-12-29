import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlatList, Image, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { CampaignFilter } from '@/types/crm/campaign.types';
import type { MessageTemplate } from '@/types/crm/template.types';

import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import { AppSwitch } from '@/components/ui/AppSwitch';
import { FilterBuilder } from '@/components/crm/FilterBuilder';
import campaignsService from '@/services/crm/campaigns.service';
import templatesService from '@/services/crm/templates.service';
import { scheduleAfterRender } from '@/utils/scheduleAfterRender';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';
import { useCrmRouteBase } from '@/components/crm/screens/useCrmRouteBase';
import { formatUploadProgress, uploadFileToSupabaseStorage } from '@/lib/supabaseStorage';

type Channel = 'app' | 'email' | 'whatsapp';

export default function CampaignAddScreen() {
  const router = useRouter();
  const { copyFrom, templateId: initialTemplateId } = useLocalSearchParams<{
    copyFrom?: string;
    templateId?: string;
  }>();
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const { baseHref } = useCrmRouteBase();
  const isDark = colorScheme === 'dark';

  const [title, setTitle] = useState('');
  const [channel, setChannel] = useState<Channel>('whatsapp');
  const [message, setMessage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<MessageTemplate | null>(null);
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);

  const [activeFilter, setActiveFilter] = useState<CampaignFilter | null>(null);
  const [reachCount, setReachCount] = useState<number | null>(null);
  const [sendNow, setSendNow] = useState(false);

  const [messageModal, setMessageModal] = useState(false);
  const [audienceModal, setAudienceModal] = useState(false);
  const [previewModal, setPreviewModal] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const loadInitial = useCallback(async () => {
    if (!accessToken) return;
    try {
      const [allRes, approvedRes] = await Promise.allSettled([
        templatesService.list<any>({ limit: 100, page: 1, type: 'WHATSAPP' }, { accessToken }),
        templatesService.approved<any>({ accessToken }),
      ]);
      const listed = allRes.status === 'fulfilled' ? C.asList(allRes.value.data, ['templates', 'items']) : [];
      const approved =
        approvedRes.status === 'fulfilled' ? C.asList(approvedRes.value.data, ['templates', 'items']) : [];
      const approvedIds = new Set(approved.map((a: any) => a.id));
      const merged = listed.map((t: any) => ({
        ...t,
        whatsappStatus: approvedIds.has(t.id) ? 'APPROVED' : t.whatsappStatus,
      }));
      setTemplates(merged);

      if (initialTemplateId) {
        const match = merged.find((t: any) => String(t.id) === String(initialTemplateId));
        if (match) {
          setSelectedTemplate(match);
          setTitle(match.displayName || match.name || '');
          setMessage(match.bodyContent || '');
          setImageUrl(match.mediaUrl || '');
        }
      }
      if (copyFrom) {
        const cRes = await campaignsService.getById<any>(copyFrom, { accessToken });
        const c = cRes.data?.data?.campaign;
        if (c) {
          setTitle(`${c.title} (Copy)`);
          setMessage(c.message || '');
          setImageUrl(c.mediaUrl || '');
        }
      }
    } catch {
      // ignore
    }
  }, [accessToken, copyFrom, initialTemplateId]);

  useEffect(() => {
    return scheduleAfterRender(() => {
      void loadInitial();
    });
  }, [loadInitial]);

  const handleUploadImage = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== 'granted') {
        notifyError('Photo permission is needed to attach an image.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        allowsMultipleSelection: false,
        mediaTypes: 'images',
        quality: 0.85,
      });
      if (res.canceled || !res.assets.length) return;
      const asset = res.assets[0];
      setUploadingImage(true);
      setUploadProgress(0);
      const uploaded = await uploadFileToSupabaseStorage({
        accessToken,
        bucket: 'campaign-media',
        fileName: asset.fileName,
        fileNamePrefix: 'campaign',
        fileSize: asset.fileSize,
        folder: 'crm/campaigns',
        localUri: asset.uri,
        mimeType: asset.mimeType || 'image/jpeg',
        onProgress: ({ progress }) => setUploadProgress(progress),
      });
      setImageUrl(uploaded.publicUrl);
      notifySuccess('Campaign image uploaded');
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to upload image.' });
    } finally {
      setUploadingImage(false);
      setUploadProgress(null);
    }
  };

  const handleApplyFilter = async (filter: CampaignFilter) => {
    setActiveFilter(filter);
    setAudienceModal(false);
    if (!accessToken) return;
    try {
      const res = await campaignsService.previewFilter<any>(filter, 1, 1, { accessToken });
      const total = Number(res.data?.data?.pagination?.total ?? 0);
      setReachCount(total);
      notifySuccess(`Matched ${total} people`);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to count matching recipients.' });
    }
  };

  const saveCampaign = async (mode: 'draft' | 'send') => {
    if (!accessToken) return;
    if (!title.trim() || !message.trim()) {
      notifyError('Enter a campaign name and message first.', { title: 'Missing fields' });
      return;
    }

    try {
      setSaving(true);
      const created = await campaignsService.create<any>(
        {
          ...(imageUrl.trim() ? { mediaType: 'IMAGE' as const, mediaUrl: imageUrl.trim() } : {}),
          ...(selectedTemplate?.id ? { templateId: selectedTemplate.id } : {}),
          message: message.trim(),
          title: title.trim(),
        },
        { accessToken },
      );
      const newId = created.data?.data?.id;
      if (newId && activeFilter) {
        await campaignsService.addFilteredRecipients(newId, { filter: activeFilter }, { accessToken });
      }
      if (newId && mode === 'send') {
        if (channel === 'whatsapp') {
          await campaignsService.sendWhatsApp(newId, { accessToken });
          notifySuccess('WhatsApp campaign queued');
        } else {
          await campaignsService.send(newId, { accessToken });
          notifySuccess('Campaign sent');
        }
      } else {
        notifySuccess('Draft saved');
      }
      if (newId) {
        router.replace(`${baseHref}/campaigns/CampaignProfile?id=${newId}` as any);
      } else {
        router.replace(`${baseHref}/campaigns` as any);
      }
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to save campaign.' });
    } finally {
      setSaving(false);
    }
  };

  const scheduleDateStr = new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', weekday: 'short' });

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 py-3.5">
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text className="text-[16px] font-semibold text-[#5B4BFF]">Cancel</Text>
        </Pressable>
        <Text className={`text-[18px] font-extrabold ${C.ink}`}>New campaign</Text>
        <Pressable disabled={saving} onPress={() => void saveCampaign('draft')} hitSlop={10}>
          <Text className={`text-[16px] font-extrabold ${saving ? 'text-[#A59DFF]' : 'text-[#5B4BFF]'}`}>Draft</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 110, paddingTop: 6 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Name</Text>
        <View
          style={C.soft}
          className="mb-4 h-14 justify-center rounded-[18px] border-2 border-[#5B4BFF] bg-white px-4 dark:bg-gray-900"
        >
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="iPhone 15 EMI week"
            placeholderTextColor="#9A96AE"
            style={{ minWidth: 0 }}
            className={`text-[15px] font-semibold ${C.ink}`}
          />
        </View>

        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Send by</Text>
        <View className="mb-4 flex-row justify-between">
          {(
            [
              { icon: 'message-circle', id: 'whatsapp', label: 'WhatsApp' },
              { icon: 'bell', id: 'app', label: 'App' },
              { icon: 'mail', id: 'email', label: 'Email' },
            ] as const
          ).map(item => {
            const active = channel === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  setChannel(item.id);
                  if (item.id === 'email') notifyInfo('Info', 'TalkTime sends via WhatsApp & App notifications.');
                }}
                style={active ? undefined : C.soft}
                className={`h-14 w-[31.5%] flex-row items-center justify-center rounded-[18px] bg-white dark:bg-gray-900 ${
                  active ? 'border-2 border-[#5B4BFF]' : ''
                }`}
              >
                <Feather name={item.icon} size={15} color={isDark ? '#FFFFFF' : '#15121F'} />
                <Text className={`ml-1.5 text-[14px] font-bold ${C.ink}`}>{item.label}</Text>
                {active && (
                  <View className="absolute -right-1 -top-1 h-5 w-5 items-center justify-center rounded-full bg-[#5B4BFF]">
                    <Feather name="check" size={11} color="#FFFFFF" />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {/* Message Selector Row */}
        <Pressable
          onPress={() => setMessageModal(true)}
          style={C.soft}
          className="mb-3 flex-row items-center rounded-[22px] bg-white p-4 dark:bg-gray-900"
        >
          <View className="mr-3.5 h-11 w-11 items-center justify-center rounded-full bg-[#E8F8EE]">
            <Feather name="file-text" size={18} color="#15803D" />
          </View>
          <View className="mr-2 min-w-0 flex-1">
            <Text className={`text-[12px] ${C.muted}`}>Message</Text>
            <Text numberOfLines={1} className={`mt-0.5 text-[15px] font-extrabold ${C.ink}`}>
              {selectedTemplate
                ? `${selectedTemplate.displayName} · ${selectedTemplate.whatsappStatus}`
                : message.trim() || 'Write message or pick template'}
            </Text>
          </View>
          <Feather name="chevron-right" size={17} color="#C3C0D0" />
        </Pressable>

        {/* Who gets it Row */}
        <Pressable
          onPress={() => setAudienceModal(true)}
          style={C.soft}
          className="mb-4 flex-row items-center rounded-[22px] bg-white p-4 dark:bg-gray-900"
        >
          <View className="mr-3.5 h-11 w-11 items-center justify-center rounded-full bg-[#EEECFF]">
            <Feather name="users" size={18} color="#5B4BFF" />
          </View>
          <View className="mr-2 min-w-0 flex-1">
            <Text className={`text-[12px] ${C.muted}`}>Who gets it</Text>
            <Text numberOfLines={1} className={`mt-0.5 text-[15px] font-extrabold ${C.ink}`}>
              {reachCount !== null ? `Matched · ${reachCount} people` : 'Choose customers & leads filter'}
            </Text>
          </View>
          <Feather name="chevron-right" size={17} color="#C3C0D0" />
        </Pressable>

        {/* Schedule Card */}
        <View style={C.soft} className="overflow-hidden rounded-[22px] bg-white dark:bg-gray-900">
          <View className="flex-row items-center justify-between px-4 py-3.5">
            <Text className={`text-[14px] ${C.muted}`}>Send now</Text>
            <AppSwitch accessibilityLabel="Send now" value={sendNow} onValueChange={setSendNow} />
          </View>
          <View className="flex-row items-center justify-between border-t border-gray-100 px-4 py-3.5 dark:border-gray-800">
            <Text className={`text-[14px] ${C.muted}`}>Date</Text>
            <Text className={`text-[14px] font-extrabold ${C.ink}`}>{scheduleDateStr}</Text>
          </View>
          <View className="flex-row items-center justify-between border-t border-gray-100 px-4 py-3.5 dark:border-gray-800">
            <Text className={`text-[14px] ${C.muted}`}>Time</Text>
            <Text className={`text-[14px] font-extrabold ${C.ink}`}>{sendNow ? 'Immediately' : '10:00 AM'}</Text>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Sticky Footer */}
      <View className="absolute bottom-0 left-0 right-0 flex-row justify-between bg-[#F3F2F8] px-5 pb-5 pt-3 dark:bg-gray-950">
        <Pressable
          onPress={() => setPreviewModal(true)}
          style={C.soft}
          className="w-[48.5%] flex-row items-center justify-center rounded-full bg-white py-3.5 dark:bg-gray-900"
        >
          <Feather name="eye" size={17} color={isDark ? '#FFFFFF' : '#15121F'} />
          <Text className={`ml-2 text-[15px] font-extrabold ${C.ink}`}>Preview</Text>
        </Pressable>
        <Pressable
          disabled={saving}
          onPress={() => void saveCampaign('send')}
          className="w-[48.5%] flex-row items-center justify-center rounded-full bg-[#5B4BFF] py-3.5"
        >
          <Feather name="send" size={16} color="#FFFFFF" />
          <Text className="ml-2 text-[15px] font-extrabold text-white">
            {saving ? 'Saving…' : sendNow ? 'Send now' : 'Plan send'}
          </Text>
        </Pressable>
      </View>

      {/* Message & Template Picker Modal */}
      <Modal visible={messageModal} transparent animationType="slide" onRequestClose={() => setMessageModal(false)}>
        <View className="flex-1 justify-end bg-black/45">
          <View className="max-h-[82%] rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${C.ink}`}>Message & template</Text>
              <Pressable onPress={() => setMessageModal(false)}>
                <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text className={`mb-1.5 text-[12px] font-bold ${C.muted}`}>Custom message</Text>
              <TextInput
                multiline
                value={message}
                onChangeText={setMessage}
                placeholder="Hi {{name}}, check out this offer at TalkTime Mobile!"
                placeholderTextColor="#9A96AE"
                style={{ minHeight: 90, minWidth: 0 }}
                textAlignVertical="top"
                className={`mb-3 rounded-2xl bg-[#F6F5FA] p-3 text-[14px] dark:bg-gray-800 ${C.ink}`}
              />
              <Pressable
                onPress={() => void handleUploadImage()}
                className="mb-4 h-11 flex-row items-center justify-center rounded-full bg-[#EEECFF]"
              >
                <Feather name="image" size={16} color="#5B4BFF" />
                <Text className="ml-2 text-[13px] font-bold text-[#5B4BFF]">
                  {uploadingImage ? formatUploadProgress(uploadProgress) : imageUrl ? 'Change image' : 'Attach image'}
                </Text>
              </Pressable>

              {templates.length > 0 && (
                <>
                  <Text className={`mb-2 text-[12px] font-bold ${C.muted}`}>Or pick a saved template</Text>
                  <FlatList
                    scrollEnabled={false}
                    data={templates}
                    keyExtractor={t => String(t.id)}
                    renderItem={({ item }) => (
                      <Pressable
                        onPress={() => {
                          setSelectedTemplate(item);
                          if (!title.trim()) setTitle(item.displayName || item.name);
                          setMessage(item.bodyContent || '');
                          if (item.mediaUrl) setImageUrl(item.mediaUrl);
                          setMessageModal(false);
                        }}
                        className="mb-2 flex-row items-center justify-between rounded-2xl bg-[#F6F5FA] px-4 py-3 dark:bg-gray-800"
                      >
                        <View className="mr-2 flex-1">
                          <Text className={`text-[14px] font-bold ${C.ink}`}>{item.displayName}</Text>
                          <Text numberOfLines={1} className={`text-[12px] ${C.muted}`}>
                            {item.bodyContent}
                          </Text>
                        </View>
                        <Text className="text-[11px] font-bold text-[#15803D]">{item.whatsappStatus}</Text>
                      </Pressable>
                    )}
                  />
                </>
              )}
              <Pressable
                onPress={() => setMessageModal(false)}
                className="mt-3 h-12 items-center justify-center rounded-full bg-[#5B4BFF]"
              >
                <Text className="text-[15px] font-extrabold text-white">Done</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Audience Filter Modal */}
      <Modal visible={audienceModal} transparent animationType="slide" onRequestClose={() => setAudienceModal(false)}>
        <View className="flex-1 justify-end bg-black/45">
          <View className="max-h-[82%] rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${C.ink}`}>Who gets it</Text>
              <Pressable onPress={() => setAudienceModal(false)}>
                <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <FilterBuilder onApply={(f: CampaignFilter) => void handleApplyFilter(f)} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Preview Modal */}
      <Modal visible={previewModal} transparent animationType="fade" onRequestClose={() => setPreviewModal(false)}>
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className="w-full max-w-sm rounded-[26px] bg-white p-5 dark:bg-gray-900">
            <Text className={`mb-3 text-[17px] font-extrabold ${C.ink}`}>Message preview</Text>
            <View className="rounded-[18px] bg-[#E9F9E6] p-4 dark:bg-emerald-950/40">
              {!!imageUrl && (
                <Image source={{ uri: imageUrl }} resizeMode="cover" className="mb-3 h-32 w-full rounded-xl" />
              )}
              <Text className={`text-[15px] font-extrabold ${C.ink}`}>{title || 'Campaign title'}</Text>
              <Text className={`mt-1.5 text-[14px] leading-5 ${C.ink}`}>
                {message || 'Your WhatsApp campaign message appears here.'}
              </Text>
            </View>
            <Pressable
              onPress={() => setPreviewModal(false)}
              className="mt-4 h-11 items-center justify-center rounded-full bg-[#5B4BFF]"
            >
              <Text className="text-[14px] font-bold text-white">Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
