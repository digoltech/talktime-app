import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import type { ActionCenterItem, OpsRules } from '@/types/ops.types';

import { CommonHeader } from '@/components/common/CommonHeader';
import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { Button } from '@/components/ui/Button';
import notificationsService from '@/services/crm/notifications.service';
import opsService from '@/services/ops.service';

const priorityStyle = {
  HIGH: 'bg-rose-100 text-rose-700',
  LOW: 'bg-slate-100 text-slate-700',
  MEDIUM: 'bg-amber-100 text-amber-700',
} as const;

export default function ActionCenterScreen() {
  const { accessToken, role } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<ActionCenterItem[]>([]);
  const [rules, setRules] = useState<OpsRules | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    if (!accessToken) return;
    try {
      const [actionRes, rulesRes] = await Promise.all([
        opsService.getActionCenter<any>({ accessToken }),
        opsService.getRules<any>(undefined, { accessToken }),
      ]);
      setItems((actionRes.data?.data?.items || []) as ActionCenterItem[]);
      setRules((rulesRes.data?.data?.rules || null) as OpsRules | null);
    } catch (error) {
      notifyError(error, { title: 'Failed to load action center' });
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, [accessToken]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
  };

  const runAutomation = async () => {
    if (!accessToken) return;
    setBusyId('automation');
    try {
      await opsService.runAutomation({ accessToken });
      notifySuccess('Automation run completed');
      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to run automation' });
    } finally {
      setBusyId(null);
    }
  };

  const openItem = async (item: ActionCenterItem) => {
    if (!accessToken) return;
    setBusyId(item.id);
    try {
      if (item.type === 'NOTIFICATION' && item.entityId) {
        await notificationsService.markRead(item.entityId, { accessToken });
      } else if (item.type === 'EXPORT_RETRY' && item.entityId) {
        router.push('/settings/export-jobs' as any);
      } else if (item.type === 'DISCOUNT_APPROVAL') {
        router.push(`/(tabs)/sales/discountRequest/DiscountRequestProfile?id=${item.entityId}` as any);
      } else if (item.entityType === 'Lead' && item.entityId) {
        router.push(`/(tabs)/crm/leads/LeadProfile?id=${item.entityId}` as any);
      } else if (item.entityType === 'FollowUp' && item.meta?.leadId) {
        router.push(`/(tabs)/crm/leads/LeadProfile?id=${item.meta.leadId}` as any);
      } else if (item.entityType === 'Campaign' && item.entityId) {
        router.push(`/(tabs)/crm/campaigns/CampaignProfile?id=${item.entityId}` as any);
      } else if (item.entityType === 'InventoryWaitlist' && item.meta?.leadId) {
        router.push(`/(tabs)/crm/leads/LeadProfile?id=${item.meta.leadId}` as any);
      } else if (item.entityType === 'CustomerJourney' && item.meta?.customerId) {
        router.push(`/(tabs)/customers/CustomerProfile?id=${item.meta.customerId}` as any);
      } else if (item.type === 'TASK') {
        router.push(
          role === 'STORE_MANAGER'
            ? '/manager-home/Tasks'
            : role === 'ADMIN'
              ? '/admin-home/Tasks'
              : '/settings/action-center' as any,
        );
      }

      await load();
    } catch (error) {
      notifyError(error, { title: 'Failed to open item' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        <CommonHeader title="Action Center" description="Urgent work, approvals, retries, and due journeys." />

        <View className="px-4">
          <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-4">
            <Text className="text-sm font-semibold text-gray-900 dark:text-white">Ops Rules</Text>
            <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Lead SLA {rules?.leadResponseHours ?? '-'}h • Follow-up escalation {rules?.followUpEscalationMinutes ?? '-'}m
            </Text>
            <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Reservation warning {rules?.reservationExpiringHours ?? '-'}h • Retention due window {rules?.retentionDueHours ?? '-'}h
            </Text>
            <View className="mt-3">
              <Button
                title={busyId === 'automation' ? 'Running...' : 'Run Automation Sweep'}
                variant="secondary"
                size="small"
                onPress={runAutomation}
                loading={busyId === 'automation'}
              />
            </View>
          </View>

          {loading ? (
            <Text className="text-sm text-gray-500 dark:text-gray-400">Loading action center...</Text>
          ) : items.length === 0 ? (
            <View className="bg-white dark:bg-gray-900 rounded-2xl p-6 border border-gray-200 dark:border-gray-800">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white">No urgent work</Text>
              <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                Your inbox is clear for now.
              </Text>
            </View>
          ) : (
            items.map(item => (
              <Pressable
                key={item.id}
                onPress={() => openItem(item)}
                className="bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200 dark:border-gray-800 mb-3"
              >
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-sm font-semibold text-gray-900 dark:text-white">
                      {item.title}
                    </Text>
                    <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      {item.message}
                    </Text>
                  </View>
                  <Text className={`text-[10px] px-2 py-1 rounded-full ${priorityStyle[item.priority] || priorityStyle.MEDIUM}`}>
                    {item.priority}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between mt-3">
                  <Text className="text-[11px] text-gray-500 dark:text-gray-400">
                    {item.dueAt ? new Date(item.dueAt).toLocaleString() : item.type.replaceAll('_', ' ')}
                  </Text>
                  <Text className="text-[11px] font-semibold text-violet-600 dark:text-violet-400">
                    {busyId === item.id ? 'Opening...' : item.cta.replaceAll('_', ' ')}
                  </Text>
                </View>
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
