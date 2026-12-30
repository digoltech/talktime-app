import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import type { MessageTemplate } from '@/types/crm/template.types';

import { notifyError } from '@/lib/toast';
import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import { mapApiError } from '@/lib/errors/mapApiError';
import templatesService from '@/services/crm/templates.service';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';
import { useCrmRouteBase } from '@/components/crm/screens/useCrmRouteBase';

type Tab = 'all' | 'approved' | 'draft' | 'waiting';

const statusPill = (status?: string) => {
  const s = String(status || 'DRAFT').toUpperCase();
  if (s === 'APPROVED') return { bg: 'bg-[#E8F8EE]', dot: true, label: 'Approved', text: 'text-[#15803D]' };
  if (s === 'PENDING_APPROVAL') return { bg: 'bg-[#FDF3E3]', dot: true, label: 'Waiting', text: 'text-[#B45309]' };
  if (s === 'REJECTED') return { bg: 'bg-[#FDECEC]', dot: true, label: 'Rejected', text: 'text-[#D93025]' };
  return { bg: 'bg-[#F1EFF8] dark:bg-gray-800', dot: false, label: 'Draft', text: 'text-[#6B6780] dark:text-gray-300' };
};

const langName = (code?: string) => {
  switch (String(code || 'en').toLowerCase()) {
    case 'hi':
      return 'Hindi';
    case 'gu':
      return 'Gujarati';
    default:
      return 'English';
  }
};

const catName = (cat?: string) => {
  switch (String(cat || '').toUpperCase()) {
    case 'UTILITY':
      return 'Update';
    case 'AUTHENTICATION':
      return 'Login code';
    default:
      return 'Offer';
  }
};

export default function TemplateIndexScreen() {
  const router = useRouter();
  const { accessToken, role } = useAuth();
  const { colorScheme } = useColorScheme();
  const { baseHref } = useCrmRouteBase();
  const isDark = colorScheme === 'dark';

  const canManage = role === 'ADMIN' || role === 'STORE_MANAGER';
  const [tab, setTab] = useState<Tab>('all');
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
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
        const res = await templatesService.list<any>({ limit: 25, page: targetPage }, { accessToken });
        const rows = C.asList(res.data, ['templates', 'items']) as MessageTemplate[];
        const nextTotalPages = Math.max(1, Number(res.data?.pagination?.totalPages ?? res.data?.totalPages ?? 1));
        setPage(targetPage);
        setTotalPages(nextTotalPages);
        setTemplates(prev => (append ? [...prev, ...rows] : rows));
      } catch (error) {
        setErrorMessage(mapApiError(error, { action: 'Load templates' }).message);
        notifyError(error, { fallbackMessage: 'Failed to load templates.' });
        if (!append) setTemplates([]);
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
    return templates.filter(t => {
      const s = String(t.whatsappStatus || '').toUpperCase();
      if (tab === 'approved') return s === 'APPROVED';
      if (tab === 'waiting') return s === 'PENDING_APPROVAL';
      if (tab === 'draft') return s === 'DRAFT';
      return true;
    });
  }, [tab, templates]);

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
        {/* Top Bar */}
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-row items-center">
            <C.MoreCircleButton
              accessibilityLabel="Back"
              icon="chevron-left"
              isDark={isDark}
              onPress={() => router.back()}
            />
            <View className="ml-3">
              <Text className={`text-[13px] font-semibold ${C.muted}`}>Ready-made WhatsApp messages</Text>
              <Text className={`text-[28px] font-extrabold leading-8 ${C.ink}`}>Templates</Text>
            </View>
          </View>
          {canManage && (
            <C.MoreCircleButton
              accessibilityLabel="New template"
              icon="plus"
              iconColor="#5B4BFF"
              isDark={isDark}
              onPress={() => router.push(`${baseHref}/templates/AddTemplate` as any)}
            />
          )}
        </View>

        {/* 4 Pill Tabs */}
        <View className="mb-5 flex-row justify-between">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'approved', label: 'Approved' },
              { id: 'waiting', label: 'Waiting' },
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
                <Text numberOfLines={1} className={`text-[12px] font-bold ${active ? 'text-white' : C.ink}`}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading && !templates.length ? (
          <ListSkeleton rows={4} showSearch={false} />
        ) : errorMessage && !templates.length ? (
          <EmptyStateCard
            actionLabel="Retry"
            description={errorMessage}
            icon="alert-circle"
            iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
            iconColor="#D93025"
            onAction={() => void load(false)}
            title="Could not load templates"
          />
        ) : filtered.length === 0 ? (
          <View style={C.soft} className="items-center rounded-[24px] bg-white p-8 dark:bg-gray-900">
            <Feather name="message-circle" size={28} color="#9A96AE" />
            <Text className={`mt-3 text-[15px] font-bold ${C.ink}`}>No templates yet</Text>
            <Text className={`mt-1 text-center text-[12px] ${C.muted}`}>
              {canManage ? 'Tap + above to create a WhatsApp template.' : 'No templates in this tab.'}
            </Text>
          </View>
        ) : (
          <View style={C.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            {filtered.map((t, idx) => {
              const pill = statusPill(t.whatsappStatus);
              const varsCount = Array.isArray(t.variables) ? t.variables.length : 0;
              const subtitle = [catName(t.category), langName(t.language), varsCount > 0 ? `${varsCount} fields` : null]
                .filter(Boolean)
                .join(' · ');

              return (
                <Pressable
                  key={t.id}
                  onPress={() => router.push(`${baseHref}/templates/TemplateProfile?id=${t.id}` as any)}
                  className={`flex-row items-center px-4 py-3.5 ${
                    idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                  }`}
                >
                  <View className="mr-3.5 h-11 w-11 items-center justify-center rounded-full bg-[#E8F8EE] dark:bg-emerald-950/50">
                    <Feather name="message-circle" size={18} color="#15803D" />
                  </View>
                  <View className="mr-2 min-w-0 flex-1">
                    <Text numberOfLines={1} className={`text-[15px] font-extrabold ${C.ink}`}>
                      {t.displayName}
                    </Text>
                    <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${C.muted}`}>
                      {subtitle}
                    </Text>
                  </View>
                  <View className={`mr-2 rounded-full px-3 py-1 ${pill.bg}`}>
                    <Text className={`text-[11px] font-bold ${pill.text}`}>
                      {pill.dot ? `• ${pill.label}` : pill.label}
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

        <Text className={`mt-5 text-center text-[12px] leading-5 ${C.muted}`}>
          WhatsApp checks each new message before you can send it.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
