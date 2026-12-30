import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import type { Campaign } from '@/types/crm/campaign.types';

import { notifyError } from '@/lib/toast';
import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import { mapApiError } from '@/lib/errors/mapApiError';
import campaignsService from '@/services/crm/campaigns.service';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';
import { useCrmRouteBase } from '@/components/crm/screens/useCrmRouteBase';

type Tab = 'all' | 'draft' | 'planned' | 'sent';

const statusBadge = (status?: string) => {
  const s = String(status || 'DRAFT').toUpperCase();
  if (s === 'SENT') return { bg: 'bg-[#E8F8EE]', dot: true, label: 'Sent', text: 'text-[#15803D]' };
  if (s === 'SENDING') return { bg: 'bg-[#E8F8EE]', dot: true, label: 'Running', text: 'text-[#15803D]' };
  if (s === 'SCHEDULED') return { bg: 'bg-[#EEECFF]', dot: true, label: 'Planned', text: 'text-[#5B4BFF]' };
  if (s === 'FAILED') return { bg: 'bg-[#FDECEC]', dot: true, label: 'Failed', text: 'text-[#D93025]' };
  return { bg: 'bg-[#F1EFF8] dark:bg-gray-800', dot: false, label: 'Draft', text: 'text-[#6B6780] dark:text-gray-300' };
};

export default function CampaignIndexScreen() {
  const router = useRouter();
  const { accessToken, role } = useAuth();
  const { colorScheme } = useColorScheme();
  const { baseHref } = useCrmRouteBase();
  const isDark = colorScheme === 'dark';

  const canManage = role === 'ADMIN' || role === 'STORE_MANAGER';
  const [tab, setTab] = useState<Tab>('all');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(
    async (quiet = false, targetPage = 1, append = false) => {
      if (!accessToken) return;
      try {
        if (append) setLoadingMore(true);
        else if (!quiet) setLoading(true);
        setErrorMessage(null);
        const res = await campaignsService.list<any>({ limit: 25, page: targetPage }, { accessToken });
        const rows = C.asList(res.data, ['campaigns', 'items']) as Campaign[];
        const nextTotalPages = Math.max(1, Number(res.data?.pagination?.totalPages ?? res.data?.totalPages ?? 1));
        setPage(targetPage);
        setTotalPages(nextTotalPages);
        setCampaigns(prev => (append ? [...prev, ...rows] : rows));
      } catch (error) {
        setErrorMessage(mapApiError(error, { action: 'Load campaigns' }).message);
        notifyError(error, { fallbackMessage: 'Failed to load campaigns.' });
        if (!append) setCampaigns([]);
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    [accessToken],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const filtered = useMemo(() => {
    return campaigns.filter(c => {
      const s = String(c.status || '').toUpperCase();
      if (tab === 'planned') return s === 'SCHEDULED';
      if (tab === 'sent') return s === 'SENT' || s === 'SENDING';
      if (tab === 'draft') return s === 'DRAFT';
      return true;
    });
  }, [campaigns, tab]);

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 44 }}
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
        {/* Top bar */}
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-row items-center">
            <C.MoreCircleButton
              accessibilityLabel="Back"
              icon="chevron-left"
              isDark={isDark}
              onPress={() => router.back()}
            />
            <View className="ml-3">
              <Text className={`text-[13px] font-semibold ${C.muted}`}>Send offers to many</Text>
              <Text className={`text-[28px] font-extrabold leading-8 ${C.ink}`}>Campaigns</Text>
            </View>
          </View>
          {canManage && (
            <C.MoreCircleButton
              accessibilityLabel="New campaign"
              icon="plus"
              iconColor="#5B4BFF"
              isDark={isDark}
              onPress={() => router.push(`${baseHref}/campaigns/AddCampaign` as any)}
            />
          )}
        </View>

        {/* 4 Pill Tabs */}
        <View className="mb-5 flex-row justify-between">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'planned', label: 'Planned' },
              { id: 'sent', label: 'Sent' },
              { id: 'draft', label: 'Draft' },
            ] as const
          ).map(item => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setTab(item.id)}
                style={active ? undefined : C.soft}
                className={`h-10 w-[23.5%] items-center justify-center rounded-full ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                }`}
              >
                <Text className={`text-[13px] font-bold ${active ? 'text-white' : C.ink}`}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {loading && !campaigns.length ? (
          <ListSkeleton rows={4} showSearch={false} />
        ) : errorMessage && !campaigns.length ? (
          <EmptyStateCard
            actionLabel="Retry"
            description={errorMessage}
            icon="alert-circle"
            iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
            iconColor="#D93025"
            onAction={() => void load(false)}
            title="Could not load campaigns"
          />
        ) : filtered.length === 0 ? (
          <View style={C.soft} className="items-center rounded-[24px] bg-white p-8 dark:bg-gray-900">
            <Feather name="send" size={28} color="#9A96AE" />
            <Text className={`mt-3 text-[15px] font-bold ${C.ink}`}>No campaigns yet</Text>
            <Text className={`mt-1 text-center text-[12px] ${C.muted}`}>
              {canManage ? 'Tap + above to plan a WhatsApp or push campaign.' : 'No campaigns in this tab.'}
            </Text>
          </View>
        ) : (
          <View style={C.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            {filtered.map((c, idx) => {
              const badge = statusBadge(c.status);
              const count = Number(c.sentToCount || c._count?.recipients || 0);
              const channel = c.messageTemplate ? 'WhatsApp' : 'Message';
              const subtitle = `${channel} · ${count > 0 ? `${count} people` : String(c.status || 'draft').toLowerCase()}`;

              return (
                <Pressable
                  key={c.id}
                  onPress={() => router.push(`${baseHref}/campaigns/CampaignProfile?id=${c.id}` as any)}
                  className={`flex-row items-center px-4 py-3.5 ${
                    idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                  }`}
                >
                  <View className="mr-3.5 h-11 w-11 items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50">
                    <Feather name="send" size={18} color="#5B4BFF" />
                  </View>
                  <View className="mr-2 min-w-0 flex-1">
                    <Text numberOfLines={1} className={`text-[15px] font-extrabold ${C.ink}`}>
                      {c.title}
                    </Text>
                    <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${C.muted}`}>
                      {subtitle}
                    </Text>
                  </View>
                  <View className={`mr-2 rounded-full px-3 py-1 ${badge.bg}`}>
                    <Text className={`text-[11px] font-bold ${badge.text}`}>
                      {badge.dot ? `• ${badge.label}` : badge.label}
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={16} color="#C3C0D0" />
                </Pressable>
              );
            })}
            {page < totalPages && (
              <Pressable
                disabled={loadingMore}
                onPress={() => void load(true, page + 1, true)}
                className="border-t border-gray-100 py-3.5 items-center dark:border-gray-800"
              >
                <Text className="text-[13px] font-bold text-[#5B4BFF]">
                  {loadingMore ? 'Loading more…' : 'Load more'}
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
