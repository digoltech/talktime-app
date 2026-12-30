import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';

import type { Lead } from '@/types/crm/lead.types';

import { notifyError } from '@/lib/toast';
import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import { mapApiError } from '@/lib/errors/mapApiError';
import leadsService from '@/services/crm/leads.service';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { LeadImportModal } from '@/components/crm/LeadImportModal';
import { LeadExportModal } from '@/components/crm/LeadExportModal';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';
import { useCrmRouteBase } from '@/components/crm/screens/useCrmRouteBase';

const STAGE_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'NEW_LEAD', label: 'New' },
  { key: 'CONTACTED', label: 'Talked' },
  { key: 'INTERESTED', label: 'Interested' },
  { key: 'QUALIFIED', label: 'Ready' },
  { key: 'PROPOSAL_SENT', label: 'Offer' },
  { key: 'WON', label: 'Won' },
] as const;

export default function LeadIndexScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const { baseHref } = useCrmRouteBase();
  const isDark = colorScheme === 'dark';

  const [leads, setLeads] = useState<Lead[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [stageTab, setStageTab] = useState<(typeof STAGE_TABS)[number]['key']>('ALL');
  const [toolsOpen, setToolsOpen] = useState(false);

  const load = useCallback(
    async (quiet = false, targetPage = 1, append = false) => {
      if (!accessToken) return;
      try {
        if (append) setLoadingMore(true);
        else if (!quiet) setLoading(true);
        setErrorMessage(null);
        const res = await leadsService.list<any>({ limit: 30, page: targetPage }, { accessToken });
        const rows = C.asList(res.data, ['leads', 'items']) as Lead[];
        const nextTotalPages = Math.max(1, Number(res.data?.pagination?.totalPages ?? res.data?.totalPages ?? 1));
        setPage(targetPage);
        setTotalPages(nextTotalPages);
        setLeads(prev => (append ? [...prev, ...rows] : rows));
      } catch (error) {
        setErrorMessage(mapApiError(error, { action: 'Load leads' }).message);
        notifyError(error, { fallbackMessage: 'Failed to load leads.' });
        if (!append) setLeads([]);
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

  const openCount = useMemo(
    () => leads.filter(l => !['LOST', 'WON'].includes(String(l.pipelineStage || l.status).toUpperCase())).length,
    [leads],
  );
  const hotCount = useMemo(() => leads.filter(l => Number(l.leadScore ?? 0) >= 70).length, [leads]);

  const countForTab = useCallback(
    (key: string) => {
      if (key === 'ALL') return leads.length;
      return leads.filter(l => String(l.pipelineStage || l.status).toUpperCase() === key).length;
    },
    [leads],
  );

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter(l => {
      const stage = String(l.pipelineStage || l.status).toUpperCase();
      if (stageTab !== 'ALL' && stage !== stageTab) return false;
      if (!q) return true;
      return [l.customer?.name, l.customer?.phoneNumber, l.brand, l.model, l.leadSource, l.budgetNotes]
        .filter(Boolean)
        .some(v => String(v).toLowerCase().includes(q));
    });
  }, [leads, search, stageTab]);

  const nextActionHint = (l: Lead) => {
    const score = Number(l.leadScore ?? 0);
    const stage = String(l.pipelineStage || l.status).toUpperCase();
    if (stage === 'WON') return 'Closed won';
    if (stage === 'LOST') return 'Closed lost';
    if (stage === 'PROPOSAL_SENT') return 'Send offer';
    if (score >= 70) return 'Call now';
    if (stage === 'INTERESTED' || stage === 'QUALIFIED') return 'Book visit';
    return 'Nurture';
  };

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
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header */}
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-row items-center">
            <C.MoreCircleButton
              accessibilityLabel="Back"
              icon="chevron-left"
              isDark={isDark}
              onPress={() => router.back()}
            />
            <View className="ml-3">
              <Text className={`text-[13px] font-semibold ${C.muted}`}>
                {openCount} open · {hotCount} hot
              </Text>
              <Text className={`text-[28px] font-extrabold leading-8 ${C.ink}`}>Leads</Text>
            </View>
          </View>
          <C.MoreCircleButton
            accessibilityLabel="Add lead"
            icon="plus"
            iconColor="#5B4BFF"
            isDark={isDark}
            onPress={() => router.push(`${baseHref}/leads/AddLead` as any)}
          />
        </View>

        {/* Search Pill */}
        <View style={C.soft} className="mb-4 h-12 flex-row items-center rounded-full bg-white px-4 dark:bg-gray-900">
          <Feather name="search" size={17} color="#9A96AE" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search name, mobile or phone ..."
            placeholderTextColor="#9A96AE"
            style={{ minWidth: 0 }}
            className={`ml-2.5 flex-1 text-[14px] ${C.ink}`}
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Feather name="x" size={16} color="#9A96AE" />
            </Pressable>
          ) : (
            <Pressable onPress={() => setToolsOpen(true)} hitSlop={8}>
              <Feather name="sliders" size={17} color="#5B4BFF" />
            </Pressable>
          )}
        </View>

        {/* Horizontal Stage Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
          {STAGE_TABS.map(tab => {
            const active = stageTab === tab.key;
            const count = countForTab(tab.key);
            return (
              <Pressable
                key={tab.key}
                onPress={() => setStageTab(tab.key)}
                style={active ? undefined : C.soft}
                className={`mr-2 h-10 flex-row items-center rounded-full px-4 ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                }`}
              >
                <Text className={`text-[13px] font-bold ${active ? 'text-white' : C.ink}`}>
                  {tab.label}{' '}
                  <Text className={active ? 'text-white/80' : 'text-[#5B4BFF]'}>{count > 0 ? count : ''}</Text>
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Leads Grouped Card */}
        {loading && !leads.length ? (
          <ListSkeleton rows={4} showSearch={false} />
        ) : errorMessage && !leads.length ? (
          <EmptyStateCard
            actionLabel="Retry"
            description={errorMessage}
            icon="alert-circle"
            iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
            iconColor="#D93025"
            onAction={() => void load(false)}
            title="Could not load leads"
          />
        ) : filteredLeads.length === 0 ? (
          <View style={C.soft} className="items-center rounded-[24px] bg-white p-8 dark:bg-gray-900">
            <Feather name="zap" size={28} color="#9A96AE" />
            <Text className={`mt-3 text-[15px] font-bold ${C.ink}`}>No leads found</Text>
            <Text className={`mt-1 text-center text-[12px] ${C.muted}`}>
              Tap + above to capture a new buyer inquiry.
            </Text>
          </View>
        ) : (
          <View style={C.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            {filteredLeads.map((l, idx) => {
              const name = l.customer?.name || `Lead #${l.id}`;
              const device = [l.brand, l.model].filter(Boolean).join(' ');
              const budget = C.formatCompactBudget(l.budgetMin, l.budgetMax);
              const when = l.purchaseTimeline ? C.timelineShortLabel(l.purchaseTimeline).toLowerCase() : '';
              const subtitle = [device || l.preferredPaymentMethod || 'Inquiry', budget, when]
                .filter(Boolean)
                .join(' · ');
              const tone = C.scoreTone(l.leadScore);

              return (
                <Pressable
                  key={l.id}
                  onPress={() => router.push(`${baseHref}/leads/LeadProfile?id=${l.id}` as any)}
                  className={`flex-row items-center px-4 py-3.5 ${
                    idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                  }`}
                >
                  <View className="mr-3.5 h-11 w-11 items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50">
                    <Text className="text-[14px] font-extrabold text-[#5B4BFF]">{C.initials(name)}</Text>
                  </View>

                  <View className="mr-2 min-w-0 flex-1">
                    <Text numberOfLines={1} className={`text-[15px] font-extrabold ${C.ink}`}>
                      {name}
                    </Text>
                    <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${C.muted}`}>
                      {subtitle}
                    </Text>
                  </View>

                  <View className="mr-2 items-end">
                    <View className={`rounded-full px-2.5 py-0.5 ${tone.bg}`}>
                      <Text className={`text-[11px] font-bold ${tone.text}`}>{tone.label}</Text>
                    </View>
                    <Text className={`mt-1 text-[11px] font-semibold ${C.muted}`}>{nextActionHint(l)}</Text>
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

      {/* Import/Export Tools Modal */}
      <Modal visible={toolsOpen} transparent animationType="slide" onRequestClose={() => setToolsOpen(false)}>
        <View className="flex-1 justify-end bg-black/40">
          <View className="rounded-t-[28px] bg-white p-5 dark:bg-gray-900">
            <View className="mb-4 flex-row items-center justify-between">
              <Text className={`text-[18px] font-extrabold ${C.ink}`}>Import or export leads</Text>
              <Pressable onPress={() => setToolsOpen(false)}>
                <Feather name="x" size={22} color={isDark ? '#FFFFFF' : '#15121F'} />
              </Pressable>
            </View>
            <View className="mb-3">
              <LeadImportModal
                onImported={() => {
                  setToolsOpen(false);
                  void load(true);
                }}
              />
            </View>
            <LeadExportModal defaultFilters={{}} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
