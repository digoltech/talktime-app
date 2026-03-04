import { MaterialIcons } from '@expo/vector-icons';
import { useMemo, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, View, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { useAuth } from '@/context/AuthContext';
import leadsService from '@/services/crm/leads.service';
import campaignsService from '@/services/crm/campaigns.service';
import followUpsService from '@/services/crm/followUps.service';
import templatesService from '@/services/crm/templates.service';
import notificationsService from '@/services/crm/notifications.service';
import crmIntelligenceService from '@/services/crm/intelligence.service';

type DashboardFilters = {
  brand?: string;
  dateFrom?: string;
  dateTo?: string;
  employeeId?: string;
  leadStatus?: string;
  paymentPref?: string;
  search?: string;
  source?: string;
  storeId?: string;
  templateStatus?: string;
};

type ModuleItem = { icon: string; route: string; title: string };
type Metric = { icon: string; label: string; value: number };

const inDateRange = (date: string, from?: string, to?: string) => {
  const current = new Date(date).getTime();
  if (Number.isNaN(current)) return false;
  if (from && current < new Date(from).getTime()) return false;
  if (to && current > new Date(to).getTime()) return false;
  return true;
};

// ─── Sub-components ────────────────────────────────────────────────────────

/** Gradient metric card */
function MetricCard({ icon, label, value, accent = false }: Metric & { accent?: boolean }) {
  return (
    <View
      className="w-[48%] mb-3 rounded-2xl overflow-hidden"
      style={{
        shadowColor: accent ? '#6D00D9' : '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: accent ? 0.18 : 0.07,
        shadowRadius: 8,
        elevation: accent ? 6 : 3,
      }}
    >
      {accent ? (
        <LinearGradient colors={['#7C10E8', '#4F00A8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} className="p-4">
          <View className="flex-row items-center justify-between mb-3">
            <View className="w-8 h-8 rounded-full bg-white/20 items-center justify-center">
              <MaterialIcons name={icon as any} size={16} color="#fff" />
            </View>
            <Text className="text-xs font-medium text-white/70 uppercase tracking-widest">{label}</Text>
          </View>
          <Text className="text-3xl font-bold text-white">{value}</Text>
        </LinearGradient>
      ) : (
        <View className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 p-4 rounded-2xl">
          <View className="flex-row items-center justify-between mb-3">
            <View className="w-8 h-8 rounded-full bg-violet-50 dark:bg-violet-900/30 items-center justify-center">
              <MaterialIcons name={icon as any} size={16} color="#6D00D9" />
            </View>
            <Text className="text-xs font-medium text-gray-400 dark:text-gray-500 uppercase tracking-widest">
              {label}
            </Text>
          </View>
          <Text className="text-3xl font-bold text-gray-900 dark:text-white">{value}</Text>
        </View>
      )}
    </View>
  );
}

/** Funnel bar row */
function FunnelRow({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <View className="mb-3">
      <View className="flex-row justify-between mb-1">
        <Text className="text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wide">{label}</Text>
        <View className="flex-row items-center gap-2">
          <Text className="text-xs text-gray-400 dark:text-gray-500">{pct}%</Text>
          <Text className="text-sm font-bold text-gray-900 dark:text-white">{value}</Text>
        </View>
      </View>
      <View className="h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
        <View className="h-2 rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
      </View>
    </View>
  );
}

/** Section header */
function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View className="flex-row justify-between items-center mb-3 mt-2">
      <Text className="text-base font-bold text-gray-900 dark:text-white tracking-tight">{title}</Text>
      {action && (
        <Pressable onPress={onAction}>
          <Text className="text-xs font-semibold text-violet-600 dark:text-violet-400">{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Module grid tile */
function ModuleTile({ icon, title, onPress }: { icon: string; title: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      className="w-[31%] bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl p-3 mb-3 items-center"
      style={({ pressed }) => ({
        opacity: pressed ? 0.75 : 1,
        transform: [{ scale: pressed ? 0.97 : 1 }],
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
        elevation: 2,
      })}
    >
      <LinearGradient
        colors={['#F3E8FF', '#EDE0FF']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        className="w-11 h-11 rounded-2xl items-center justify-center mb-2"
      >
        <MaterialIcons name={icon as any} size={20} color="#6D00D9" />
      </LinearGradient>
      <Text className="text-[11px] text-center font-semibold text-gray-700 dark:text-gray-200" numberOfLines={1}>
        {title}
      </Text>
    </Pressable>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────

export default function CRMDashboardPage() {
  const router = useRouter();
  const params = useLocalSearchParams<DashboardFilters>();
  const { accessToken, role, storeId } = useAuth();

  const [loading, setLoading] = useState(false);
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [managerFocus, setManagerFocus] = useState<Metric[]>([]);
  const [funnel, setFunnel] = useState<any>(null);

  const isManager = role === 'STORE_MANAGER';
  const isAdmin = role === 'ADMIN';
  const effectiveStoreId = isManager ? storeId || '' : params.storeId || '';

  const modules = useMemo<ModuleItem[]>(
    () =>
      [
        { icon: 'person-search', route: '/(tabs)/crm/leads', title: 'Leads' },
        { icon: 'event-note', route: '/(tabs)/crm/followups', title: 'Follow-ups' },
        { icon: 'record-voice-over', route: '/(tabs)/crm/campaigns', title: 'Campaigns' },
        { icon: 'article', route: '/(tabs)/crm/templates', title: 'Templates' },
        { icon: 'timeline', route: '/(tabs)/crm/activities', title: 'Activities' },
        { icon: 'notifications', route: '/(tabs)/crm/notifications', title: 'Notifications' },
        { icon: 'groups', route: '/(tabs)/customers', title: 'Customers' },
        { icon: 'local-offer', route: '/(tabs)/crm/campaigns/AddCampaign', title: 'Offer Alerts' },
        { icon: 'analytics', route: '/(tabs)/crm/dashboard/analysis', title: 'Analytics' },
        { icon: 'tune', route: '/(tabs)/crm/dashboard/filters', title: 'Filters' },
        isAdmin || isManager ? { icon: 'rule', route: '/(tabs)/crm/dashboard/rules', title: 'Rules' } : null,
      ].filter(Boolean) as ModuleItem[],
    [isAdmin, isManager],
  );

  const activeFilters = useMemo(
    () =>
      [
        effectiveStoreId ? `Store #${effectiveStoreId}` : null,
        params.dateFrom ? `From: ${params.dateFrom}` : null,
        params.dateTo ? `To: ${params.dateTo}` : null,
        params.brand ? `Brand: ${params.brand}` : null,
        params.source ? `Source: ${params.source}` : null,
        params.paymentPref ? `Payment: ${params.paymentPref}` : null,
        params.employeeId ? `Employee #${params.employeeId}` : null,
        params.leadStatus ? `Lead: ${params.leadStatus}` : null,
        params.templateStatus ? `Template: ${params.templateStatus}` : null,
      ].filter(Boolean) as string[],
    [
      effectiveStoreId,
      params.brand,
      params.dateFrom,
      params.dateTo,
      params.employeeId,
      params.leadStatus,
      params.paymentPref,
      params.source,
      params.templateStatus,
    ],
  );

  useEffect(() => {
    const load = async () => {
      if (!accessToken) return;
      setLoading(true);
      try {
        const leadsParams: Record<string, unknown> = { limit: 300, page: 1 };
        if (effectiveStoreId) leadsParams.storeId = Number(effectiveStoreId);
        if (params.leadStatus) leadsParams.status = params.leadStatus;
        if (params.search) leadsParams.search = params.search;

        const [
          leadsRes,
          followSummaryRes,
          campaignsRes,
          templatesRes,
          unreadRes,
          todayRes,
          overdueRes,
          missedRes,
          funnelRes,
        ] = await Promise.all([
          leadsService.list<any>(leadsParams, { accessToken }),
          followUpsService.summary<any>({ accessToken }),
          campaignsService.list<any>({ limit: 300, page: 1 }, { accessToken }),
          templatesService.list<any>({ limit: 300, page: 1 }, { accessToken }),
          notificationsService.getUnreadCount<any>({ accessToken }),
          followUpsService.today<any>({ accessToken }).catch(() => ({ data: { data: { followUps: [] } } })),
          followUpsService.overdue<any>({ accessToken }).catch(() => ({ data: { data: { followUps: [] } } })),
          followUpsService.missed<any>({ accessToken }).catch(() => ({ data: { data: { followUps: [] } } })),
          crmIntelligenceService
            .getFunnel<any>(
              {
                ...(effectiveStoreId ? { storeId: Number(effectiveStoreId) } : {}),
                ...(params.dateFrom ? { dateFrom: params.dateFrom } : {}),
                ...(params.dateTo ? { dateTo: params.dateTo } : {}),
                ...(params.employeeId ? { employeeId: Number(params.employeeId) } : {}),
                ...(params.paymentPref ? { paymentPref: params.paymentPref } : {}),
                ...(params.source ? { source: params.source } : {}),
              },
              { accessToken },
            )
            .catch(() => ({ data: { data: null } })),
        ]);

        const leads = ((leadsRes.data?.data?.leads || []) as any[]).filter(l => {
          if (params.brand && !(l.brand || '').toLowerCase().includes(params.brand.toLowerCase())) return false;
          if ((params.dateFrom || params.dateTo) && !inDateRange(l.createdAt, params.dateFrom, params.dateTo))
            return false;
          return true;
        });

        const campaigns = ((campaignsRes.data?.data?.campaigns || []) as any[]).filter(c => {
          if ((params.dateFrom || params.dateTo) && !inDateRange(c.createdAt, params.dateFrom, params.dateTo))
            return false;
          return true;
        });

        const templates = ((templatesRes.data?.data || []) as any[]).filter(t => {
          if (params.templateStatus && t.whatsappStatus !== params.templateStatus) return false;
          if ((params.dateFrom || params.dateTo) && !inDateRange(t.createdAt, params.dateFrom, params.dateTo))
            return false;
          return true;
        });

        const pending = Number(followSummaryRes.data?.data?.pending || 0);
        const completed = Number(followSummaryRes.data?.data?.completed || 0);
        const today = Number(todayRes.data?.data?.followUps?.length || 0);
        const overdue = Number(overdueRes.data?.data?.followUps?.length || 0);
        const missed = Number(missedRes.data?.data?.followUps?.length || 0);

        setMetrics([
          { icon: 'person-search', label: 'Leads', value: leads.length },
          { icon: 'event-note', label: 'Pending', value: pending },
          { icon: 'record-voice-over', label: 'Campaigns', value: campaigns.length },
          { icon: 'article', label: 'Templates', value: templates.length },
          { icon: 'notifications', label: 'Unread Alerts', value: Number(unreadRes.data?.data?.unreadCount || 0) },
        ]);

        setManagerFocus([
          { icon: 'today', label: 'Today', value: today },
          { icon: 'warning-amber', label: 'Overdue', value: overdue },
          { icon: 'report-gmailerrorred', label: 'Missed', value: missed },
          { icon: 'check-circle-outline', label: 'Completed', value: completed },
        ]);

        setFunnel(funnelRes.data?.data || null);
      } catch {
        setMetrics([]);
        setManagerFocus([]);
        setFunnel(null);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [
    accessToken,
    effectiveStoreId,
    params.brand,
    params.dateFrom,
    params.dateTo,
    params.employeeId,
    params.leadStatus,
    params.paymentPref,
    params.search,
    params.source,
    params.templateStatus,
  ]);

  // Funnel max for bar scaling
  const funnelMax = funnel
    ? Math.max(
        funnel.stageCounts?.PENDING || 0,
        funnel.stageCounts?.INTERESTED || 0,
        funnel.stageCounts?.NEGOTIATION || 0,
        funnel.stageCounts?.WON || 0,
        1,
      )
    : 1;

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView className="px-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        {/* ── Hero Header ── */}
        <LinearGradient
          colors={['#720e9e', '#EE82EE']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          className="rounded-3xl px-5 pt-6 pb-5 mt-4 mb-4 overflow-hidden"
          style={{
            shadowColor: '#720e9e',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.35,
            shadowRadius: 16,
            elevation: 10,
          }}
        >
          {/* Decorative circle */}
          <View className="absolute -top-8 -right-8 w-32 h-32 rounded-full bg-white/5" pointerEvents="none" />
          <View className="absolute top-10 -right-4 w-20 h-20 rounded-full bg-white/5" pointerEvents="none" />

          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-row items-center gap-2">
              <View className="w-7 h-7 rounded-full bg-white/20 items-center justify-center">
                <MaterialIcons name={isAdmin ? 'admin-panel-settings' : 'store'} size={14} color="#fff" />
              </View>
              <Text className="text-xs font-semibold text-white uppercase tracking-widest">
                {isAdmin ? 'Admin · All CRM' : 'Store-bound'}
              </Text>
            </View>
            <View className="px-3 py-1 rounded-full bg-white/15 border border-white/20">
              <Text className="text-[10px] font-bold text-white uppercase tracking-widest">
                {isAdmin ? 'Global' : 'My Store'}
              </Text>
            </View>
          </View>

          <Text className="text-2xl font-bold text-white leading-tight">
            {isAdmin ? 'Cross-Store\nPerformance' : 'My Store\nPerformance'}
          </Text>
          <Text className="text-xs text-white mt-2 leading-relaxed">
            {isAdmin
              ? 'Filter by store, date, brand or status for deeper analysis.'
              : 'Date, brand and status filters available. Store is fixed.'}
          </Text>
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/(tabs)/crm/dashboard/analysis',
                params: { ...params, ...(isManager ? {} : { storeId: effectiveStoreId || params.storeId || '' }) },
              } as any)
            }
            className="mt-4 self-start rounded-2xl border border-white/20 bg-white/15 px-4 py-2.5"
          >
            <Text className="text-xs font-bold uppercase tracking-widest text-white">Open Full Analytics</Text>
          </Pressable>
        </LinearGradient>

        {/* ── Active Filters ── */}
        <SectionHeader
          title="Active Filters"
          action="Manage"
          onAction={() =>
            router.push({
              params: { ...(isManager ? { ...params } : { ...params, storeId: effectiveStoreId }), target: 'dashboard' },
              pathname: '/(tabs)/crm/dashboard/filters',
            } as any)
          }
        />

        {activeFilters.length > 0 ? (
          <View className="flex-row flex-wrap mb-4 gap-2">
            {activeFilters.map(item => (
              <View
                key={item}
                className="flex-row items-center px-3 py-1.5 rounded-full bg-violet-50 dark:bg-violet-900/30 border border-violet-200 dark:border-violet-800"
              >
                <View className="w-1.5 h-1.5 rounded-full bg-violet-500 mr-1.5" />
                <Text className="text-xs font-semibold text-violet-700 dark:text-violet-300">{item}</Text>
              </View>
            ))}
          </View>
        ) : (
          <View className="flex-row items-center mb-4 px-3 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-900 border border-dashed border-gray-300 dark:border-gray-700">
            <MaterialIcons name="filter-list-off" size={14} color="#9CA3AF" />
            <Text className="text-xs text-gray-400 dark:text-gray-500 ml-2">
              No filters applied — showing all data.
            </Text>
          </View>
        )}

        {/* ── Store Follow-up Focus (manager only) ── */}
        {isManager && (
          <>
            <SectionHeader title="Follow-up Focus" />
            <View className="flex-row flex-wrap justify-between mb-2">
              {managerFocus.map((metric, i) => (
                <MetricCard key={metric.label} {...metric} accent={i === 1 /* Overdue */} />
              ))}
            </View>
          </>
        )}

        {/* ── Lead Funnel ── */}
        {funnel && (
          <>
            <SectionHeader title="Lead Funnel" />
            <View
              className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl p-4 mb-4"
              style={{
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.06,
                shadowRadius: 8,
                elevation: 2,
              }}
            >
              <FunnelRow label="Pending" value={funnel.stageCounts?.PENDING || 0} max={funnelMax} color="#A855F7" />
              <FunnelRow
                label="Interested"
                value={funnel.stageCounts?.INTERESTED || 0}
                max={funnelMax}
                color="#7C10E8"
              />
              <FunnelRow
                label="Negotiation"
                value={funnel.stageCounts?.NEGOTIATION || 0}
                max={funnelMax}
                color="#5B00BF"
              />
              <FunnelRow label="Won" value={funnel.stageCounts?.WON || 0} max={funnelMax} color="#3D0082" />

              <View className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800 flex-row gap-4">
                <View className="flex-row items-center gap-1.5">
                  <View className="w-2 h-2 rounded-full bg-violet-500" />
                  <Text className="text-xs text-gray-500 dark:text-gray-400">
                    Win rate{' '}
                    <Text className="font-bold text-gray-900 dark:text-white">
                      {funnel.stagePercentages?.WON_FROM_TOTAL || 0}%
                    </Text>
                  </Text>
                </View>
                <View className="flex-row items-center gap-1.5">
                  <View className="w-2 h-2 rounded-full bg-gray-400" />
                  <Text className="text-xs text-gray-500 dark:text-gray-400">
                    Drop{' '}
                    <Text className="font-bold text-gray-900 dark:text-white">
                      {funnel.dropOff?.pendingToInterestedDrop || 0}
                    </Text>
                  </Text>
                </View>
              </View>
            </View>
          </>
        )}

        {/* ── CRM Modules ── */}
        <SectionHeader title="CRM Modules" />
        <View className="flex-row flex-wrap justify-between">
          {modules.map(item => (
            <ModuleTile
              key={item.title}
              icon={item.icon}
              title={item.title}
              onPress={() => router.push(item.route as any)}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
