import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';

import type { Campaign, CampaignFilter } from '@/types/crm/campaign.types';

import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import { FilterBuilder } from '@/components/crm/FilterBuilder';
import campaignsService from '@/services/crm/campaigns.service';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';
import { useCrmRouteBase } from '@/components/crm/screens/useCrmRouteBase';

export function CampaignProfileScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken, role } = useAuth();
  const { colorScheme } = useColorScheme();
  const { baseHref } = useCrmRouteBase();
  const isDark = colorScheme === 'dark';

  const canManage = role === 'ADMIN' || role === 'STORE_MANAGER';
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sending, setSending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [audienceModalOpen, setAudienceModalOpen] = useState(false);

  const load = useCallback(
    async (quiet = false) => {
      if (!accessToken || !id) return;
      try {
        if (!quiet) setLoading(true);
        const res = await campaignsService.getById<any>(id, { accessToken });
        setCampaign((res.data?.data?.campaign ?? null) as Campaign | null);
      } catch (error) {
        notifyError(error, { fallbackMessage: 'Failed to load campaign.' });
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

  const sentCount = Number(campaign?.sentToCount ?? campaign?.recipients?.length ?? 0);
  const deliveredCount = Number(campaign?.deliveredCount ?? 0);
  const readCount = Number(campaign?.readCount ?? 0);
  const failedCount = Number(campaign?.failedCount ?? 0);
  const baseMax = Math.max(sentCount, deliveredCount, readCount, failedCount, 1);

  const formatDateTime = (iso?: string | null) => {
    if (!iso) return 'Draft';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Draft';
    return d.toLocaleDateString('en-US', { day: 'numeric', hour: 'numeric', minute: '2-digit', month: 'short' });
  };

  const handleSendAction = async () => {
    if (!accessToken || !id) return;
    try {
      setSending(true);
      await campaignsService.sendWhatsApp(id, { accessToken });
      notifySuccess(failedCount > 0 ? 'Retrying failed recipients' : 'Campaign queued on WhatsApp');
      void load(true);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to queue WhatsApp campaign.' });
    } finally {
      setSending(false);
    }
  };

  const handleCopy = () => {
    if (!id) return;
    router.push(`${baseHref}/campaigns/AddCampaign?copyFrom=${id}` as any);
  };

  const handleApplyFilterRecipients = async (filter: CampaignFilter) => {
    if (!accessToken || !id) return;
    try {
      const res = await campaignsService.addFilteredRecipients<any>(id, { filter }, { accessToken });
      notifySuccess(`Added ${res.data?.data?.addedCount ?? 0} recipients`);
      setAudienceModalOpen(false);
      void load(true);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to add recipients.' });
    }
  };

  const handleDelete = async () => {
    if (!accessToken || !id) return;
    setMenuOpen(false);
    try {
      await campaignsService.remove(id, { accessToken });
      notifySuccess('Campaign deleted');
      router.replace(`${baseHref}/campaigns` as any);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to delete campaign.' });
    }
  };

  const metricBars = [
    { color: 'bg-[#5B4BFF]', label: 'Sent', value: sentCount },
    { color: 'bg-[#5B4BFF]', label: 'Delivered', value: deliveredCount },
    { color: 'bg-[#5B4BFF]', label: 'Read', value: readCount },
    { color: 'bg-[#D93025]', label: 'Failed', value: failedCount },
  ];

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <C.MoreHeader
        isDark={isDark}
        onBack={() => router.back()}
        right={
          canManage ? (
            <C.MoreCircleButton
              accessibilityLabel="Campaign actions"
              icon="more-horizontal"
              isDark={isDark}
              onPress={() => setMenuOpen(true)}
            />
          ) : undefined
        }
        title="Campaign"
      />

      {loading && !campaign ? (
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
            <Text className={`text-[13px] font-semibold ${C.muted}`}>
              WhatsApp · {formatDateTime(campaign?.sentAt || campaign?.scheduledAt || campaign?.createdAt)}
            </Text>
            <Text className={`mb-4 mt-0.5 text-[24px] font-extrabold ${C.ink}`}>{campaign?.title}</Text>

            {/* Progress Card */}
            <View style={C.soft} className="mb-4 rounded-[24px] bg-white p-5 dark:bg-gray-900">
              {metricBars.map((row, idx) => {
                const pct = row.value > 0 ? Math.max(8, Math.round((row.value / baseMax) * 100)) : 4;
                return (
                  <View key={row.label} className={idx < metricBars.length - 1 ? 'mb-3.5' : ''}>
                    <View className="mb-1.5 flex-row items-center justify-between">
                      <Text className={`text-[14px] font-bold ${C.ink}`}>{row.label}</Text>
                      <Text className={`text-[14px] font-extrabold ${C.ink}`}>{row.value.toLocaleString()}</Text>
                    </View>
                    <View className="h-2.5 overflow-hidden rounded-full bg-[#F1EFF8] dark:bg-gray-800">
                      <View className={`h-2.5 rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                    </View>
                  </View>
                );
              })}
            </View>

            {/* 2 KPI Cards */}
            <View className="mb-5 flex-row justify-between">
              <View style={C.soft} className="w-[48.5%] rounded-[22px] bg-white p-4 dark:bg-gray-900">
                <Text className={`text-[13px] font-semibold ${C.muted}`}>Recipients</Text>
                <Text className={`mt-1 text-[26px] font-extrabold ${C.ink}`}>
                  {campaign?._count?.recipients ?? campaign?.recipients?.length ?? sentCount}
                </Text>
              </View>
              <View style={C.soft} className="w-[48.5%] rounded-[22px] bg-white p-4 dark:bg-gray-900">
                <Text className={`text-[13px] font-semibold ${C.muted}`}>Read rate</Text>
                <Text className={`mt-1 text-[26px] font-extrabold ${C.ink}`}>
                  {sentCount > 0 ? `${Math.round((readCount / sentCount) * 100)}%` : '0%'}
                </Text>
                <Text className="mt-0.5 text-[12px] font-bold text-[#15803D]">{deliveredCount} delivered</Text>
              </View>
            </View>

            {/* Message Preview */}
            <Text className={`mb-2.5 text-[18px] font-extrabold ${C.ink}`}>Message</Text>
            <View style={C.soft} className="rounded-[24px] bg-white p-4 dark:bg-gray-900">
              <View className="rounded-[18px] bg-[#E9F9E6] p-4 dark:bg-emerald-950/35">
                {campaign?.mediaUrl ? (
                  <Image
                    source={{ uri: campaign.mediaUrl }}
                    resizeMode="cover"
                    className="mb-3 h-36 w-full rounded-2xl"
                  />
                ) : (
                  <View className="mb-3 h-32 items-center justify-center rounded-2xl bg-white dark:bg-gray-900">
                    <Feather name="image" size={26} color="#9A96AE" />
                  </View>
                )}
                <Text className={`text-[15px] font-extrabold ${C.ink}`}>{campaign?.title}</Text>
                <Text className={`mt-1.5 text-[14px] leading-5 ${C.ink}`}>{campaign?.message}</Text>
                <Pressable
                  onPress={() => {
                    if (campaign?.offerLink) void Linking.openURL(campaign.offerLink);
                    else notifyInfo('Offer preview');
                  }}
                  className="mt-3 items-center border-t border-black/10 pt-2.5 dark:border-white/10"
                >
                  <Text className="text-[14px] font-bold text-[#0284C7]">View offer</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>

          {/* Bottom Bar */}
          <View className="absolute bottom-0 left-0 right-0 flex-row justify-between bg-[#F3F2F8] px-5 pb-5 pt-3 dark:bg-gray-950">
            <Pressable
              onPress={handleCopy}
              style={C.soft}
              className="w-[48.5%] items-center justify-center rounded-full bg-white py-3.5 dark:bg-gray-900"
            >
              <Text className={`text-[15px] font-extrabold ${C.ink}`}>Copy</Text>
            </Pressable>
            <Pressable
              disabled={sending || !canManage}
              onPress={() => void handleSendAction()}
              className="w-[48.5%] items-center justify-center rounded-full bg-[#5B4BFF] py-3.5"
            >
              <Text className="text-[15px] font-extrabold text-white">
                {sending ? 'Sending…' : failedCount > 0 ? `Retry ${failedCount} failed` : 'Send WhatsApp'}
              </Text>
            </Pressable>
          </View>
        </>
      )}

      {/* Actions Sheet */}
      <Modal visible={menuOpen} transparent animationType="slide" onRequestClose={() => setMenuOpen(false)}>
        <View className="flex-1 justify-end bg-black/40">
          <View className="rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${C.ink}`}>Campaign options</Text>
              <Pressable onPress={() => setMenuOpen(false)}>
                <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
              </Pressable>
            </View>
            <Pressable
              onPress={() => {
                setMenuOpen(false);
                setAudienceModalOpen(true);
              }}
              className="mb-2 rounded-2xl bg-[#F6F5FA] px-4 py-3.5 dark:bg-gray-800"
            >
              <Text className={`text-[15px] font-bold ${C.ink}`}>Add recipients by filter</Text>
            </Pressable>
            <Pressable onPress={() => void handleDelete()} className="rounded-2xl bg-[#FDECEC] px-4 py-3.5">
              <Text className="text-[15px] font-bold text-[#D93025]">Delete campaign</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Filter Recipients Modal */}
      <Modal
        visible={audienceModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAudienceModalOpen(false)}
      >
        <View className="flex-1 justify-end bg-black/40">
          <View className="max-h-[82%] rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${C.ink}`}>Target recipients</Text>
              <Pressable onPress={() => setAudienceModalOpen(false)}>
                <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <FilterBuilder onApply={(f: CampaignFilter) => void handleApplyFilterRecipients(f)} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
