import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { notifyError } from '@/lib/toast';
import crmIntelligenceService from '@/services/crm/intelligence.service';
import { AdminExportModal } from '@/components/common/AdminExportModal';
import { Button } from '@/components/ui/Button';

type AnalyticsParams = {
  dateFrom?: string;
  dateTo?: string;
  employeeId?: string;
  leadStage?: string;
  leadStatus?: string;
  namespace?: string;
  paymentPref?: string;
  source?: string;
  storeId?: string;
  target?: string;
  templateStatus?: string;
};

type CountRow = { count: number; label: string };

function SectionHeader({ title }: { title: string }) {
  return <Text className="mb-3 mt-2 text-base font-bold text-gray-900 dark:text-white">{title}</Text>;
}

function StatCard({
  accent,
  label,
  value,
}: {
  accent?: 'emerald' | 'indigo' | 'rose' | 'violet';
  label: string;
  value: number;
}) {
  const styles =
    accent === 'emerald'
      ? 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-900/40'
      : accent === 'rose'
        ? 'bg-rose-50 border-rose-200 dark:bg-rose-950/30 dark:border-rose-900/40'
        : accent === 'indigo'
          ? 'bg-indigo-50 border-indigo-200 dark:bg-indigo-950/30 dark:border-indigo-900/40'
          : 'bg-violet-50 border-violet-200 dark:bg-violet-950/30 dark:border-violet-900/40';

  return (
    <View className={`mb-3 w-[48%] rounded-2xl border p-4 ${styles}`}>
      <Text className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</Text>
      <Text className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{value}</Text>
    </View>
  );
}

function BarList({
  colorClass,
  emptyText,
  rows,
}: {
  colorClass: string;
  emptyText: string;
  rows: CountRow[];
}) {
  const max = Math.max(...rows.map(row => row.count), 1);

  if (!rows.length) {
    return <Text className="text-xs text-gray-500 dark:text-gray-400">{emptyText}</Text>;
  }

  return (
    <View>
      {rows.map(row => {
        const pct = Math.max(6, Math.round((row.count / max) * 100));
        return (
          <View key={row.label} className="mb-3">
            <View className="mb-1 flex-row items-center justify-between">
              <Text className="mr-3 flex-1 text-xs font-semibold text-gray-700 dark:text-gray-300">{row.label}</Text>
              <Text className="text-xs font-bold text-gray-900 dark:text-white">{row.count}</Text>
            </View>
            <View className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
              <View className={`h-2 rounded-full ${colorClass}`} style={{ width: `${pct}%` }} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function CRMAnalyticsScreen({ namespace }: { namespace: 'crm' | 'sales' }) {
  const router = useRouter();
  const params = useLocalSearchParams<AnalyticsParams>();
  const { accessToken, role, storeId, userId } = useAuth();
  const isAdmin = role === 'ADMIN';
  const isManager = role === 'STORE_MANAGER';
  const isEmployee = role === 'EMPLOYEE';
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

  const effectiveStoreId = isManager ? storeId || '' : params.storeId || '';
  const effectiveEmployeeId = isEmployee ? userId || '' : isAdmin ? params.employeeId || '' : '';
  const resolvedLeadStage = params.leadStage || params.leadStatus || '';

  const query = useMemo(
    () => ({
      ...(effectiveStoreId ? { storeId: Number(effectiveStoreId) } : {}),
      ...(params.dateFrom ? { dateFrom: params.dateFrom } : {}),
      ...(params.dateTo ? { dateTo: params.dateTo } : {}),
      ...(effectiveEmployeeId ? { employeeId: Number(effectiveEmployeeId) } : {}),
      ...(resolvedLeadStage ? { leadStage: resolvedLeadStage } : {}),
      ...(params.paymentPref ? { paymentPref: params.paymentPref } : {}),
      ...(params.source ? { source: params.source } : {}),
      ...(params.templateStatus ? { templateStatus: params.templateStatus } : {}),
    }),
    [
      effectiveStoreId,
      effectiveEmployeeId,
      params.dateFrom,
      params.dateTo,
      params.paymentPref,
      params.source,
      params.templateStatus,
      resolvedLeadStage,
    ],
  );

  const activeFilters = useMemo(
    () =>
      [
        isManager
          ? `My Store #${effectiveStoreId}`
          : effectiveStoreId
            ? `Store #${effectiveStoreId}`
            : null,
        isEmployee
          ? 'My CRM'
          : effectiveEmployeeId
            ? `Employee #${effectiveEmployeeId}`
            : null,
        params.dateFrom ? `From: ${params.dateFrom}` : null,
        params.dateTo ? `To: ${params.dateTo}` : null,
        params.source ? `Source: ${params.source.replaceAll('_', ' ')}` : null,
        params.paymentPref ? `Payment: ${params.paymentPref.replaceAll('_', ' ')}` : null,
        resolvedLeadStage ? `Lead: ${resolvedLeadStage.replaceAll('_', ' ')}` : null,
        params.templateStatus ? `Template: ${params.templateStatus.replaceAll('_', ' ')}` : null,
      ].filter(Boolean) as string[],
    [
      effectiveStoreId,
      effectiveEmployeeId,
      params.dateFrom,
      params.dateTo,
      isEmployee,
      isManager,
      params.paymentPref,
      params.source,
      params.templateStatus,
      resolvedLeadStage,
    ],
  );

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await crmIntelligenceService.getOverview<any>(query, { accessToken });
      setData(res.data?.data || null);
      setLastUpdatedAt(new Date());
    } catch (error) {
      setData(null);
      notifyError(error, { title: 'Failed to load CRM analytics' });
    } finally {
      setLoading(false);
    }
  }, [accessToken, query]);

  useEffect(() => {
    void load();
  }, [load]);

  const overview = data?.overview;
  const funnel = data?.funnel;
  const filterPath = '/(tabs)/crm/dashboard/filters' as const;
  const homePath = namespace === 'crm' ? '/(tabs)/crm/dashboard' : '/(tabs)/sales';
  const screenTitle = namespace === 'crm' ? 'CRM Analytics' : 'Sales CRM Analytics';
  const backLabel = namespace === 'crm' ? 'Dashboard' : 'Sales Home';
  const exportTitle = isEmployee
    ? 'Export My CRM Analytics'
    : isManager
      ? 'Export Store CRM Analytics'
      : 'Export CRM Analytics';
  const exportDescription = isEmployee
    ? 'Exports only your own CRM analytics with the current active filters.'
    : isManager
      ? `Exports store-wide CRM analytics for Store #${effectiveStoreId || 'N/A'} with the current active filters.`
      : 'Exports the currently visible CRM analytics summary with active filters.';

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        <View className="mb-4 mt-4 rounded-3xl border border-violet-200 bg-white p-5 dark:border-violet-900/40 dark:bg-gray-900">
          <View className="flex-row items-start justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-2xl font-bold text-gray-900 dark:text-white">{screenTitle}</Text>
              <Text className="mt-2 text-[11px] text-gray-500 dark:text-gray-400">
                Last updated: {lastUpdatedAt ? lastUpdatedAt.toLocaleTimeString() : 'Waiting...'}
              </Text>
            </View>
            <View style={{ width: 112 }}>
              <Button title="Refresh" variant="outline" size="small" onPress={() => void load()} />
            </View>
          </View>
          <View className="mt-4 flex-row">
            <View className="mr-2 flex-1">
              <Button
                title="Filters"
                variant="primary"
                size="small"
                onPress={() =>
                  router.push({
                    pathname: filterPath,
                    params: { ...params, leadStage: resolvedLeadStage, namespace, target: 'analysis' },
                  } as any)
                }
              />
            </View>
            <View className="flex-1">
              <Button title={backLabel} variant="outline" size="small" onPress={() => router.push(homePath as any)} />
            </View>
          </View>
          {!isAdmin && (
            <View className="mt-3 rounded-2xl border border-violet-200 bg-violet-50 px-3 py-3 dark:border-violet-800 dark:bg-violet-900/20">
              <Text className="text-[11px] font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">
                Fixed Scope
              </Text>
              <Text className="mt-1 text-xs text-violet-700 dark:text-violet-300">
                {isEmployee
                  ? 'You are viewing only your own CRM analytics.'
                  : `You are viewing store-wide CRM analytics for Store #${effectiveStoreId || 'N/A'}.`}
              </Text>
            </View>
          )}
          <View className="mt-3">
            <AdminExportModal
              buttonLabel="Export Analytics"
              endpoint="/crm/analytics/export"
              filters={query}
              title={exportTitle}
              description={exportDescription}
              fullWidth
            />
          </View>
        </View>

        {activeFilters.length > 0 && (
          <View className="mb-4 flex-row flex-wrap">
            {activeFilters.map(item => (
              <View
                key={item}
                className="mr-2 mb-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 dark:border-violet-800 dark:bg-violet-900/30"
              >
                <Text className="text-[11px] font-semibold text-violet-700 dark:text-violet-300">{item}</Text>
              </View>
            ))}
          </View>
        )}

        {loading ? (
          <View className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <Text className="text-sm text-gray-500 dark:text-gray-400">Loading CRM analytics...</Text>
          </View>
        ) : !data ? (
          <View className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <Text className="text-sm text-gray-500 dark:text-gray-400">No CRM analytics data available.</Text>
          </View>
        ) : (
          <>
            <SectionHeader title="Overview" />
            <View className="mb-2 flex-row flex-wrap justify-between">
              <StatCard label="Total Leads" value={overview?.totalLeads || 0} accent="violet" />
              <StatCard label="Open Leads" value={overview?.openLeads || 0} accent="indigo" />
              <StatCard label="Won Leads" value={overview?.wonLeads || 0} accent="emerald" />
              <StatCard label="Lost Leads" value={overview?.lostLeads || 0} accent="rose" />
              <StatCard label="Open Follow-Ups" value={overview?.openFollowUps || 0} />
              <StatCard label="Overdue Follow-Ups" value={overview?.overdueFollowUps || 0} accent="rose" />
              <StatCard label="Campaigns" value={overview?.campaigns || 0} />
              <StatCard label="Active Templates" value={overview?.activeTemplates || 0} />
            </View>

            <SectionHeader title="Lead Funnel" />
            <View className="mb-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
              <BarList
                colorClass="bg-violet-600"
                emptyText="No funnel data available."
                rows={Object.entries(funnel?.stageCounts || {}).map(([label, count]) => ({
                  label: label.replaceAll('_', ' '),
                  count: Number(count || 0),
                }))}
              />
              <View className="mt-3 border-t border-gray-100 pt-3 dark:border-gray-800">
                <Text className="text-xs text-gray-500 dark:text-gray-400">
                  Win rate:{' '}
                  <Text className="font-bold text-gray-900 dark:text-white">
                    {funnel?.stagePercentages?.WON_FROM_TOTAL || 0}%
                  </Text>
                </Text>
              </View>
            </View>

            <SectionHeader title="Lead Sources" />
            <View className="mb-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
              <BarList colorClass="bg-emerald-500" emptyText="No lead source data." rows={data.sourceBreakdown || []} />
            </View>

            <SectionHeader title="Pipeline Stages" />
            <View className="mb-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
              <BarList colorClass="bg-amber-500" emptyText="No stage data." rows={data.stageBreakdown || []} />
            </View>

            <SectionHeader title="Owner Performance" />
            <View className="mb-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
              <BarList colorClass="bg-sky-500" emptyText="No owner data." rows={data.ownerBreakdown || []} />
            </View>

            <SectionHeader title="Follow-Up Statuses" />
            <View className="mb-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
              <BarList
                colorClass="bg-indigo-500"
                emptyText="No follow-up data."
                rows={data.followUpBreakdown?.statuses || []}
              />
              <View className="mt-3 rounded-xl bg-rose-50 px-3 py-2 dark:bg-rose-950/30">
                <Text className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                  Overdue: {data.followUpBreakdown?.overdue || 0}
                </Text>
              </View>
            </View>

            <SectionHeader title="Campaign Performance" />
            <View className="mb-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
              <BarList
                colorClass="bg-fuchsia-500"
                emptyText="No campaign data."
                rows={data.campaignBreakdown?.statuses || []}
              />
              <View className="mt-3 flex-row flex-wrap justify-between">
                <Text className="mb-1 text-xs text-gray-600 dark:text-gray-300">
                  Recipients: {data.campaignBreakdown?.totals?.recipients || 0}
                </Text>
                <Text className="mb-1 text-xs text-gray-600 dark:text-gray-300">
                  Delivered: {data.campaignBreakdown?.totals?.delivered || 0}
                </Text>
                <Text className="mb-1 text-xs text-gray-600 dark:text-gray-300">
                  Read: {data.campaignBreakdown?.totals?.read || 0}
                </Text>
                <Text className="mb-1 text-xs text-gray-600 dark:text-gray-300">
                  Failed: {data.campaignBreakdown?.totals?.failed || 0}
                </Text>
              </View>
            </View>

            <SectionHeader title="Template Statuses" />
            <View className="mb-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
              <BarList colorClass="bg-cyan-500" emptyText="No template data." rows={data.templateBreakdown || []} />
            </View>

            <SectionHeader title="Win / Loss Reasons" />
            <View className="mb-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
              <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                Top Win Reasons
              </Text>
              <BarList colorClass="bg-emerald-500" emptyText="No win reasons captured yet." rows={data.reasonBreakdown?.wins || []} />
              <View className="my-4 h-px bg-gray-100 dark:bg-gray-800" />
              <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                Top Loss Reasons
              </Text>
              <BarList colorClass="bg-rose-500" emptyText="No loss reasons captured yet." rows={data.reasonBreakdown?.losses || []} />
            </View>

            <SectionHeader title="Activity Types" />
            <View className="mb-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
              <BarList colorClass="bg-gray-700" emptyText="No activity data." rows={data.activityBreakdown || []} />
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
