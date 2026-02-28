import { MaterialIcons } from '@expo/vector-icons';
import { useMemo, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';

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
  leadStatus?: string;
  search?: string;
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
        { icon: 'tune', route: '/(tabs)/crm/dashboard/filters', title: 'Filters' },
        (isAdmin || isManager) ? { icon: 'rule', route: '/(tabs)/crm/dashboard/rules', title: 'Rules' } : null,
      ].filter(Boolean) as ModuleItem[],
    [isAdmin, isManager],
  );

  const activeFilters = useMemo(
    () =>
      [
        isManager && effectiveStoreId ? `Store #${effectiveStoreId}` : null,
        !isManager && effectiveStoreId ? `Store #${effectiveStoreId}` : null,
        params.dateFrom ? `From: ${params.dateFrom}` : null,
        params.dateTo ? `To: ${params.dateTo}` : null,
        params.brand ? `Brand: ${params.brand}` : null,
        params.leadStatus ? `Lead: ${params.leadStatus}` : null,
        params.templateStatus ? `Template: ${params.templateStatus}` : null,
      ].filter(Boolean) as string[],
    [effectiveStoreId, isManager, params.dateFrom, params.dateTo, params.brand, params.leadStatus, params.templateStatus],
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

        const [leadsRes, followSummaryRes, campaignsRes, templatesRes, unreadRes, todayRes, overdueRes, missedRes, funnelRes] =
          await Promise.all([
            leadsService.list<any>(leadsParams, { accessToken }),
            followUpsService.summary<any>({ accessToken }),
            campaignsService.list<any>({ limit: 300, page: 1 }, { accessToken }),
            templatesService.list<any>({ limit: 300, page: 1 }, { accessToken }),
            notificationsService.getUnreadCount<any>({ accessToken }),
            followUpsService.today<any>({ accessToken }).catch(() => ({ data: { data: { followUps: [] } } })),
            followUpsService.overdue<any>({ accessToken }).catch(() => ({ data: { data: { followUps: [] } } })),
            followUpsService.missed<any>({ accessToken }).catch(() => ({ data: { data: { followUps: [] } } })),
            crmIntelligenceService.getFunnel<any>(
              {
                ...(effectiveStoreId ? { storeId: Number(effectiveStoreId) } : {}),
                ...(params.dateFrom ? { dateFrom: params.dateFrom } : {}),
                ...(params.dateTo ? { dateTo: params.dateTo } : {}),
              },
              { accessToken },
            ).catch(() => ({ data: { data: null } })),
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
    params.leadStatus,
    params.search,
    params.templateStatus,
  ]);

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        <View className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 my-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              {isAdmin ? 'Admin Scope' : 'Store Scope'}
            </Text>
            <Text className="text-xs px-2 py-1 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300">
              {isAdmin ? 'All CRM' : 'Store-bound'}
            </Text>
          </View>
          <Text className="text-base font-semibold text-gray-900 dark:text-white mt-2">
            {isAdmin ? 'Cross-store CRM Performance' : 'My Store CRM Performance'}
          </Text>
          <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {isAdmin
              ? 'Use filters for store, date, brand and status level analysis.'
              : 'Filters support date, brand and status. Store is fixed to your account.'}
          </Text>
        </View>

        <View className="flex-row justify-between items-center mb-3">
          <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300">Applied Filters</Text>
          <Pressable
            onPress={() =>
              router.push({
                params: isManager ? { ...params } : { ...params, storeId: effectiveStoreId },
                pathname: '/(tabs)/crm/dashboard/filters',
              } as any)
            }
          >
            <Text className="text-sm font-semibold text-violet-600">Manage</Text>
          </Pressable>
        </View>

        {activeFilters.length > 0 && (
          <View className="flex-row flex-wrap mb-3">
            {activeFilters.map(item => (
              <Text
                key={item}
                className="text-xs mr-2 mb-2 px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300"
              >
                {item}
              </Text>
            ))}
          </View>
        )}
        {activeFilters.length === 0 && (
          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-4">No filters applied.</Text>
        )}

        <View className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 mb-4">
          <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Core Metrics</Text>
          {loading ? (
            <Text className="text-sm text-gray-500 dark:text-gray-400">Loading metrics...</Text>
          ) : (
            <View className="flex-row flex-wrap justify-between">
              {metrics.map(metric => (
                <View
                  key={metric.label}
                  className="w-[48%] mb-3 bg-gray-100 dark:bg-gray-800 rounded-xl p-3 border border-gray-200 dark:border-gray-700"
                >
                  <View className="flex-row items-center justify-between mb-1">
                    <Text className="text-xs text-gray-500 dark:text-gray-400">{metric.label}</Text>
                    <MaterialIcons name={metric.icon as any} size={14} color="#6D00D9" />
                  </View>
                  <Text className="text-2xl font-bold text-gray-900 dark:text-white">{metric.value}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {isManager && (
          <View className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 mb-4">
            <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Store Follow-up Focus</Text>
            <View className="flex-row flex-wrap justify-between">
              {managerFocus.map(metric => (
                <View
                  key={metric.label}
                  className="w-[48%] mb-3 bg-gray-100 dark:bg-gray-800 rounded-xl p-3 border border-gray-200 dark:border-gray-700"
                >
                  <View className="flex-row items-center justify-between mb-1">
                    <Text className="text-xs text-gray-500 dark:text-gray-400">{metric.label}</Text>
                    <MaterialIcons name={metric.icon as any} size={14} color="#6D00D9" />
                  </View>
                  <Text className="text-2xl font-bold text-gray-900 dark:text-white">{metric.value}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {funnel && (
          <View className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 mb-4">
            <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Lead Funnel</Text>
            <View className="flex-row flex-wrap justify-between">
              {[
                { label: 'Pending', value: funnel.stageCounts?.PENDING || 0 },
                { label: 'Interested', value: funnel.stageCounts?.INTERESTED || 0 },
                { label: 'Negotiation', value: funnel.stageCounts?.NEGOTIATION || 0 },
                { label: 'Won', value: funnel.stageCounts?.WON || 0 },
              ].map(item => (
                <View key={item.label} className="w-[48%] mb-3 bg-gray-100 dark:bg-gray-800 rounded-xl p-3 border border-gray-200 dark:border-gray-700">
                  <Text className="text-xs text-gray-500 dark:text-gray-400">{item.label}</Text>
                  <Text className="text-2xl font-bold text-gray-900 dark:text-white">{item.value}</Text>
                </View>
              ))}
            </View>
            <Text className="text-xs text-gray-500 dark:text-gray-400">
              Win rate: {funnel.stagePercentages?.WON_FROM_TOTAL || 0}% • Drop pending→interested: {funnel.dropOff?.pendingToInterestedDrop || 0}
            </Text>
          </View>
        )}

        <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">CRM Modules</Text>
        <View className="flex-row flex-wrap justify-between">
          {modules.map(item => (
            <Pressable
              key={item.title}
              className="w-[31.5%] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-3 mb-3 items-center"
              onPress={() => router.push(item.route as any)}
            >
              <View className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 items-center justify-center mb-2">
                <MaterialIcons name={item.icon as any} size={20} color="#6D00D9" />
              </View>
              <Text className="text-xs text-center font-semibold text-gray-800 dark:text-gray-200">{item.title}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
