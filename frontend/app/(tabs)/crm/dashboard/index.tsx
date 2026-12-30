import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { notifyError } from '@/lib/toast';
import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import leadsService from '@/services/crm/leads.service';
import followUpsService from '@/services/crm/followUps.service';
import campaignsService from '@/services/crm/campaigns.service';
import templatesService from '@/services/crm/templates.service';
import { CardSkeleton } from '@/components/feedback/CardSkeleton';
import crmIntelligenceService from '@/services/crm/intelligence.service';

type Scope = 'all' | 'me' | 'store';

type FilterParams = {
  dateFrom?: string;
  dateTo?: string;
  employeeId?: string;
  leadStatus?: string;
  paymentPref?: string;
  source?: string;
  storeId?: string;
  templateStatus?: string;
};

export default function CRMDashboardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<FilterParams>();
  const { accessToken, role, storeId, userId } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const isAdmin = role === 'ADMIN';
  const isManager = role === 'STORE_MANAGER';

  const [scope, setScope] = useState<Scope>(isAdmin ? 'all' : isManager ? 'store' : 'me');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [overview, setOverview] = useState<any>(null);
  const [leadsList, setLeadsList] = useState<any[]>([]);
  const [todayFollowUpsCount, setTodayFollowUpsCount] = useState(0);
  const [runningCampaignsCount, setRunningCampaignsCount] = useState(0);
  const [waitingTemplatesCount, setWaitingTemplatesCount] = useState(0);

  const queryParams = useMemo(() => {
    const out: Record<string, unknown> = {};
    if (scope === 'me' && userId) out.employeeId = Number(userId);
    else if (params.employeeId && isAdmin) out.employeeId = Number(params.employeeId);

    if (scope === 'store' && (params.storeId || storeId)) out.storeId = Number(params.storeId || storeId);
    else if (scope === 'all' && params.storeId) out.storeId = Number(params.storeId);

    if (params.dateFrom) out.dateFrom = new Date(`${params.dateFrom}T00:00:00.000`).toISOString();
    if (params.dateTo) out.dateTo = new Date(`${params.dateTo}T23:59:59.999`).toISOString();
    if (params.source) out.source = params.source;
    if (params.paymentPref) out.paymentPref = params.paymentPref;
    if (params.leadStatus) out.leadStage = params.leadStatus;
    if (params.templateStatus) out.templateStatus = params.templateStatus;
    return out;
  }, [
    isAdmin,
    params.dateFrom,
    params.dateTo,
    params.employeeId,
    params.leadStatus,
    params.paymentPref,
    params.source,
    params.storeId,
    params.templateStatus,
    scope,
    storeId,
    userId,
  ]);

  const load = useCallback(
    async (quiet = false) => {
      if (!accessToken) return;
      try {
        if (!quiet) setLoading(true);
        const [ovRes, fuRes, ldRes, cpRes, tpRes] = await Promise.allSettled([
          crmIntelligenceService.getOverview<any>(queryParams, { accessToken }),
          followUpsService.today<any>({ accessToken }),
          leadsService.list<any>({ limit: 200, page: 1 }, { accessToken }),
          campaignsService.list<any>({ limit: 100, page: 1 }, { accessToken }),
          templatesService.list<any>({ limit: 100, page: 1 }, { accessToken }),
        ]);

        const ovData = ovRes.status === 'fulfilled' ? (ovRes.value.data?.data ?? null) : null;
        setOverview(ovData);

        if (fuRes.status === 'fulfilled') {
          const fuList = C.asList(fuRes.value.data, ['followUps', 'items']);
          setTodayFollowUpsCount(fuList.length);
        }

        if (ldRes.status === 'fulfilled') {
          setLeadsList(C.asList(ldRes.value.data, ['leads', 'items']));
        }

        if (cpRes.status === 'fulfilled') {
          const camps = C.asList(cpRes.value.data, ['campaigns', 'items']);
          const active = camps.filter((c: any) =>
            ['SCHEDULED', 'SENDING'].includes(String(c.status || '').toUpperCase()),
          ).length;
          setRunningCampaignsCount(active);
        }

        if (tpRes.status === 'fulfilled') {
          const tmpls = C.asList(tpRes.value.data, ['templates', 'items']);
          const waiting = tmpls.filter((t: any) =>
            ['DRAFT', 'PENDING_APPROVAL'].includes(String(t.whatsappStatus || '').toUpperCase()),
          ).length;
          setWaitingTemplatesCount(waiting);
        }
      } catch (error) {
        notifyError(error, { fallbackMessage: 'Failed to load CRM overview.' });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, queryParams],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const scopedLeads = useMemo(() => {
    return leadsList.filter((l: any) => {
      if (scope === 'me' && userId && l.ownerId != null && String(l.ownerId) !== String(userId)) {
        return false;
      }
      return true;
    });
  }, [leadsList, scope, userId]);

  const ovSummary = overview?.overview ?? {};
  const totalLeads = Number(ovSummary.totalLeads ?? scopedLeads.length ?? 0);
  const wonLeads = Number(
    ovSummary.wonLeads ??
      scopedLeads.filter((l: any) => String(l.pipelineStage || l.status).toUpperCase() === 'WON').length,
  );
  const openLeadsCount = Number(
    ovSummary.openLeads ??
      scopedLeads.filter((l: any) => !['LOST', 'WON'].includes(String(l.pipelineStage || l.status).toUpperCase()))
        .length,
  );
  const winRate = totalLeads > 0 ? Math.round((wonLeads / totalLeads) * 100) : 0;

  // Real 7-day lead activity bars (or stage counts when all older) — zero fake constants
  const miniBars = useMemo(() => {
    const dailyCounts: number[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayStr = d.toDateString();
      dailyCounts.push(
        scopedLeads.filter((l: any) => l.createdAt && new Date(l.createdAt).toDateString() === dayStr).length,
      );
    }
    const maxDay = Math.max(...dailyCounts, 0);
    if (maxDay > 0) {
      return dailyCounts.map(c => ({
        active: c > 0,
        height: c > 0 ? Math.max(12, Math.round((c / maxDay) * 52)) : 6,
      }));
    }
    const stageRows: { count: number; label: string }[] = overview?.stageBreakdown ?? [];
    const stageMax = Math.max(...stageRows.map(r => Number(r.count || 0)), 0);
    if (stageMax > 0) {
      const slice = stageRows.slice(0, 7);
      return slice.map((r, idx) => ({
        active: idx === slice.length - 1,
        height: Number(r.count || 0) > 0 ? Math.max(12, Math.round((Number(r.count || 0) / stageMax) * 52)) : 6,
      }));
    }
    return Array.from({ length: 7 }, () => ({ active: false, height: 6 }));
  }, [overview?.stageBreakdown, scopedLeads]);

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 110 }}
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
        {/* Header */}
        <View className="mb-4 flex-row items-center justify-between">
          <View>
            <Text className={`text-[13px] font-semibold ${C.muted}`}>
              CRM · {scope === 'me' ? 'My pipeline' : scope === 'store' ? 'My store' : 'All stores'}
            </Text>
            <Text className={`text-[28px] font-extrabold leading-9 ${C.ink}`}>Win customers</Text>
          </View>
          <C.MoreCircleButton
            accessibilityLabel="Filter CRM"
            icon="filter"
            iconColor="#5B4BFF"
            isDark={isDark}
            onPress={() => router.push('/(tabs)/crm/dashboard/filters')}
          />
        </View>

        {/* Scope pills */}
        <View className="mb-4 flex-row justify-between">
          {(
            [
              { allowed: true, id: 'me', label: 'Me' },
              { allowed: isAdmin || isManager, id: 'store', label: 'My store' },
              { allowed: isAdmin, id: 'all', label: 'All stores' },
            ] as const
          ).map(item => {
            const active = scope === item.id;
            return (
              <Pressable
                key={item.id}
                disabled={!item.allowed}
                onPress={() => setScope(item.id)}
                style={active ? undefined : C.soft}
                className={`h-10 w-[31.5%] items-center justify-center rounded-full ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                } ${!item.allowed ? 'opacity-40' : ''}`}
              >
                <Text className={`text-[13px] font-bold ${active ? 'text-white' : C.ink}`}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Hero KPI Card */}
        <View
          style={C.soft}
          className="mb-4 flex-row items-center justify-between rounded-[26px] bg-white p-5 dark:bg-gray-900"
        >
          <View className="mr-3 flex-1">
            <Text className={`text-[13px] font-semibold ${C.muted}`}>
              {params.dateFrom || params.dateTo ? 'Leads won in range' : 'Leads won'}
            </Text>
            <View className="mt-1 flex-row items-baseline">
              <Text className={`text-[32px] font-extrabold ${C.ink}`}>{wonLeads}</Text>
              <Text className={`ml-1.5 text-[16px] font-bold ${C.muted}`}>of {totalLeads}</Text>
            </View>
            <Text className="mt-1 text-[13px] font-bold text-[#15803D]">{winRate}% win rate</Text>
          </View>
          <View className="flex-row items-end" style={{ height: 56 }}>
            {miniBars.map((bar, i) => (
              <View
                key={i}
                className={`ml-1.5 w-2 rounded-full ${
                  bar.active && i === miniBars.length - 1
                    ? 'bg-[#5B4BFF]'
                    : bar.active
                      ? 'bg-[#9E94FF]'
                      : 'bg-[#E5E3EE] dark:bg-gray-800'
                }`}
                style={{ height: bar.height }}
              />
            ))}
          </View>
        </View>

        {loading && !overview ? <CardSkeleton cards={2} /> : null}

        {/* 2x2 Module Grid */}
        <View className="mb-3 flex-row justify-between">
          <Pressable
            onPress={() => router.push('/(tabs)/crm/leads')}
            style={C.soft}
            className="w-[48.5%] rounded-[24px] bg-white p-4 dark:bg-gray-900"
          >
            <View className="mb-3 h-11 w-11 items-center justify-center rounded-full bg-[#FDECEC] dark:bg-red-950/50">
              <Feather name="zap" size={19} color="#D93025" />
            </View>
            <Text className={`text-[16px] font-extrabold ${C.ink}`}>Leads</Text>
            <Text className={`mt-0.5 text-[13px] ${C.muted}`}>{openLeadsCount} open</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/crm/followups')}
            style={C.soft}
            className="w-[48.5%] rounded-[24px] bg-white p-4 dark:bg-gray-900"
          >
            <View className="mb-3 h-11 w-11 items-center justify-center rounded-full bg-[#FDF3E3] dark:bg-amber-950/50">
              <Feather name="phone" size={19} color="#B45309" />
            </View>
            <Text className={`text-[16px] font-extrabold ${C.ink}`}>Follow-ups</Text>
            <Text className={`mt-0.5 text-[13px] ${C.muted}`}>{todayFollowUpsCount} today</Text>
          </Pressable>
        </View>

        <View className="mb-4 flex-row justify-between">
          <Pressable
            onPress={() => router.push('/(tabs)/crm/campaigns')}
            style={C.soft}
            className="w-[48.5%] rounded-[24px] bg-white p-4 dark:bg-gray-900"
          >
            <View className="mb-3 h-11 w-11 items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50">
              <Feather name="send" size={18} color="#5B4BFF" />
            </View>
            <Text className={`text-[16px] font-extrabold ${C.ink}`}>Campaigns</Text>
            <Text className={`mt-0.5 text-[13px] ${C.muted}`}>{runningCampaignsCount} running</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/crm/templates')}
            style={C.soft}
            className="w-[48.5%] rounded-[24px] bg-white p-4 dark:bg-gray-900"
          >
            <View className="mb-3 h-11 w-11 items-center justify-center rounded-full bg-[#E8F8EE] dark:bg-emerald-950/50">
              <Feather name="message-circle" size={19} color="#15803D" />
            </View>
            <Text className={`text-[16px] font-extrabold ${C.ink}`}>Templates</Text>
            <Text className={`mt-0.5 text-[13px] ${C.muted}`}>{waitingTemplatesCount} waiting</Text>
          </Pressable>
        </View>

        {/* Bottom Grouped Menu */}
        <View style={C.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
          <C.MoreMenuRow
            isFirst
            icon="bar-chart-2"
            iconBg="bg-[#EEECFF] dark:bg-violet-950/50"
            iconColor="#5B4BFF"
            title="Lead funnel"
            subtitle="Where leads drop off"
            onPress={() => router.push('/(tabs)/crm/dashboard/analysis')}
          />
          <C.MoreMenuRow
            icon="list"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Activity"
            subtitle="Everything done today"
            onPress={() => router.push('/(tabs)/crm/activities')}
          />
          <C.MoreMenuRow
            icon="settings"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Lead rules"
            subtitle="Hot / warm score, time limits"
            onPress={() => router.push('/(tabs)/crm/dashboard/rules')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
