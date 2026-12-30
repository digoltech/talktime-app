import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import leadsService from '@/services/crm/leads.service';
import { notifyError, notifySuccess } from '@/lib/toast';
import { CardSkeleton } from '@/components/feedback/CardSkeleton';
import crmIntelligenceService from '@/services/crm/intelligence.service';

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
] as const;

const FUNNEL_ROWS = [
  { key: 'NEW_LEAD', label: 'New' },
  { key: 'CONTACTED', label: 'Talked' },
  { key: 'INTERESTED', label: 'Interested' },
  { key: 'QUALIFIED', label: 'Ready to buy' },
  { key: 'PROPOSAL_SENT', label: 'Offer sent' },
  { key: 'WON', label: 'Won' },
] as const;

export function CRMAnalyticsScreen({ namespace }: { namespace: 'crm' | 'sales' }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ storeId?: string }>();
  const { accessToken, role, storeId, userId } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [overview, setOverview] = useState<any>(null);
  const [leads, setLeads] = useState<any[]>([]);

  const query = useMemo(() => {
    const now = new Date();
    const from = new Date();
    from.setDate(now.getDate() - days);
    const out: Record<string, unknown> = {
      dateFrom: from.toISOString(),
      dateTo: now.toISOString(),
    };
    if (role === 'STORE_MANAGER' && storeId) out.storeId = Number(storeId);
    else if (params.storeId) out.storeId = Number(params.storeId);
    if (role === 'EMPLOYEE' && userId) out.employeeId = Number(userId);
    return out;
  }, [days, params.storeId, role, storeId, userId]);

  const load = useCallback(
    async (quiet = false) => {
      if (!accessToken) return;
      try {
        if (!quiet) setLoading(true);
        const [ovRes, ldRes] = await Promise.allSettled([
          crmIntelligenceService.getOverview<any>(query, { accessToken }),
          leadsService.list<any>({ limit: 150, page: 1 }, { accessToken }),
        ]);
        if (ovRes.status === 'fulfilled') setOverview(ovRes.value.data?.data ?? null);
        if (ldRes.status === 'fulfilled') setLeads(C.asList(ldRes.value.data, ['leads', 'items']));
      } catch (error) {
        notifyError(error, { fallbackMessage: 'Failed to load lead funnel.' });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, query],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const stageCounts = useMemo(() => {
    const rows: { count: number; label: string }[] = overview?.stageBreakdown ?? [];
    const map = new Map<string, number>();
    for (const r of rows) {
      map.set(String(r.label || '').toUpperCase(), Number(r.count || 0));
    }
    const newCount = map.get('NEW_LEAD') ?? Number(overview?.funnel?.stageCounts?.PENDING ?? 0);
    const talkedCount = map.get('CONTACTED') ?? 0;
    const interestedCount = map.get('INTERESTED') ?? Number(overview?.funnel?.stageCounts?.INTERESTED ?? 0);
    const qualifiedCount = map.get('QUALIFIED') ?? 0;
    const proposalCount = map.get('PROPOSAL_SENT') ?? Number(overview?.funnel?.stageCounts?.NEGOTIATION ?? 0);
    const wonCount = map.get('WON') ?? Number(overview?.overview?.wonLeads ?? overview?.funnel?.stageCounts?.WON ?? 0);

    // Cumulative top-of-funnel progression so bars reflect every real stage cleanly
    const won = wonCount;
    const offer = proposalCount + won;
    const ready = qualifiedCount + offer;
    const interested = interestedCount + ready;
    const talked = talkedCount + interested;
    const newTotal = Math.max(Number(overview?.overview?.totalLeads ?? 0), newCount + talked, talked);

    const byKey: Record<string, number> = {
      CONTACTED: talked,
      INTERESTED: interested,
      NEW_LEAD: newTotal,
      PROPOSAL_SENT: offer,
      QUALIFIED: ready,
      WON: won,
    };

    const top = Math.max(newTotal, 1);
    return FUNNEL_ROWS.map(step => ({
      ...step,
      count: byKey[step.key] ?? 0,
      pct: newTotal > 0 ? Math.round(((byKey[step.key] ?? 0) / top) * 100) : 0,
    }));
  }, [overview]);

  const biggestDropHint = useMemo(() => {
    if (!stageCounts.length || stageCounts[0].count === 0) {
      return 'Add and update leads to see where prospects drop off.';
    }
    let worstFrom = stageCounts[0];
    let worstDrop = -1;
    for (let i = 0; i < stageCounts.length - 1; i++) {
      const drop = stageCounts[i].count - stageCounts[i + 1].count;
      if (drop > worstDrop) {
        worstDrop = drop;
        worstFrom = stageCounts[i];
      }
    }
    return `Most leads drop after "${worstFrom.label}". Send an offer within 1 day.`;
  }, [stageCounts]);

  const bestSources = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffMs = cutoff.getTime();
    const inRange = leads.filter(l => !l.createdAt || new Date(l.createdAt).getTime() >= cutoffMs);

    const map = new Map<string, { source: string; total: number; won: number }>();
    for (const l of inRange) {
      const src = String(l.leadSource || 'WALK_IN_ENTRY').toUpperCase();
      const prev = map.get(src) ?? { source: src, total: 0, won: 0 };
      prev.total += 1;
      if (String(l.pipelineStage || l.status).toUpperCase() === 'WON') prev.won += 1;
      map.set(src, prev);
    }

    if (map.size === 0 && Array.isArray(overview?.sourceBreakdown)) {
      for (const r of overview.sourceBreakdown) {
        const src = String(r.label || 'WALK_IN_ENTRY').toUpperCase();
        map.set(src, { source: src, total: Number(r.count || 0), won: 0 });
      }
    }

    return [...map.values()]
      .sort((a, b) => b.total - a.total)
      .slice(0, 5)
      .map(item => ({
        ...item,
        label: C.sourceShortLabel(item.source),
        winPct: item.total > 0 ? Math.round((item.won / item.total) * 100) : 0,
      }));
  }, [days, leads, overview]);

  const handleExport = async () => {
    if (!accessToken || exporting) return;
    try {
      setExporting(true);
      await crmIntelligenceService.post('/crm/analytics/export', { format: 'xlsx', ...query }, undefined, {
        accessToken,
      });
      notifySuccess('Export ready', 'Check Downloads to save your report');
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to export funnel report.' });
    } finally {
      setExporting(false);
    }
  };

  const sourceIcon = (src: string): keyof typeof Feather.glyphMap => {
    if (src.includes('WHATSAPP')) return 'message-circle';
    if (src.includes('INSTAGRAM')) return 'image';
    if (src.includes('CALL')) return 'phone';
    return 'shopping-bag';
  };

  const sourceBg = (src: string) => {
    if (src.includes('WHATSAPP')) return { bg: 'bg-[#E8F8EE]', color: '#15803D' };
    if (src.includes('INSTAGRAM')) return { bg: 'bg-[#FDF3E3]', color: '#B45309' };
    return { bg: 'bg-[#EEECFF]', color: '#5B4BFF' };
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950" data-namespace={namespace}>
      <C.MoreHeader
        isDark={isDark}
        onBack={() => router.back()}
        right={
          <C.MoreCircleButton
            accessibilityLabel="Export funnel"
            icon="download"
            iconColor="#5B4BFF"
            isDark={isDark}
            onPress={() => void handleExport()}
          />
        }
        title="Lead funnel"
      />

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40, paddingTop: 4 }}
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
        {/* Range pills */}
        <View className="mb-4 flex-row justify-between">
          {RANGES.map(r => {
            const active = days === r.days;
            return (
              <Pressable
                key={r.days}
                onPress={() => setDays(r.days)}
                style={active ? undefined : C.soft}
                className={`h-10 w-[31.5%] items-center justify-center rounded-full ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                }`}
              >
                <Text className={`text-[13px] font-bold ${active ? 'text-white' : C.ink}`}>{r.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {loading && !overview ? (
          <CardSkeleton cards={3} />
        ) : (
          <>
            {/* Funnel Card */}
            <View style={C.soft} className="mb-4 rounded-[26px] bg-white p-5 dark:bg-gray-900">
              {stageCounts.map((row, idx) => (
                <View key={row.key} className={idx < stageCounts.length - 1 ? 'mb-4' : ''}>
                  <View className="mb-1.5 flex-row items-center justify-between">
                    <Text className={`text-[14px] font-bold ${C.ink}`}>{row.label}</Text>
                    <View className="flex-row items-baseline">
                      <Text className={`text-[14px] font-extrabold ${C.ink}`}>{row.count}</Text>
                      <Text className={`ml-1.5 text-[12px] font-semibold ${C.muted}`}>{row.pct}%</Text>
                    </View>
                  </View>
                  <View className="h-4 overflow-hidden rounded-full bg-[#F1EFF8] dark:bg-gray-800">
                    <View
                      className="h-4 rounded-full bg-[#5B4BFF]"
                      style={{ width: `${Math.max(row.count > 0 ? 8 : 0, row.pct)}%` }}
                    />
                  </View>
                </View>
              ))}
            </View>

            {/* Drop-off Insight Callout */}
            <View style={C.soft} className="mb-5 flex-row items-center rounded-[22px] bg-white p-4 dark:bg-gray-900">
              <View className="mr-3.5 h-10 w-10 items-center justify-center rounded-full bg-[#FDF3E3]">
                <Feather name="alert-triangle" size={18} color="#B45309" />
              </View>
              <Text className={`flex-1 text-[13px] font-semibold leading-5 ${C.ink}`}>{biggestDropHint}</Text>
            </View>

            {/* Best Sources */}
            <Text className={`mb-2.5 text-[18px] font-extrabold ${C.ink}`}>Best sources</Text>
            <View style={C.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
              {bestSources.length === 0 ? (
                <Text className={`p-5 text-center text-[13px] ${C.muted}`}>No lead source data in this period.</Text>
              ) : (
                bestSources.map((src, idx) => {
                  const tone = sourceBg(src.source);
                  return (
                    <View
                      key={src.source}
                      className={`flex-row items-center px-4 py-3.5 ${
                        idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                      }`}
                    >
                      <View className={`mr-3.5 h-10 w-10 items-center justify-center rounded-full ${tone.bg}`}>
                        <Feather name={sourceIcon(src.source)} size={18} color={tone.color} />
                      </View>
                      <View className="mr-2 min-w-0 flex-1">
                        <Text numberOfLines={1} className={`text-[15px] font-extrabold ${C.ink}`}>
                          {src.label}
                        </Text>
                        <Text className={`mt-0.5 text-[12px] ${C.muted}`}>{src.total} leads</Text>
                      </View>
                      <Text className={`text-[14px] font-extrabold ${C.ink}`}>{src.winPct}% won</Text>
                    </View>
                  );
                })
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
