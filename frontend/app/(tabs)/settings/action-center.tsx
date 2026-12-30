import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, View } from 'react-native';

import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import opsService from '@/services/ops.service';
import { mapApiError } from '@/lib/errors/mapApiError';
import { notifyError, notifySuccess } from '@/lib/toast';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';
import notificationsService from '@/services/crm/notifications.service';

type FilterTab = 'all' | 'approvals' | 'customers' | 'stock';

const ACTION_LABEL = (item: any) => {
  const t = String(item.type || '').toUpperCase();
  const ent = String(item.entityType || '');
  if (t.includes('DISCOUNT') || t.includes('APPROV')) return 'Decide';
  if (ent === 'FollowUp' || t.includes('FOLLOW')) return 'Call';
  if (t.includes('RESERV') || t.includes('HOLD')) return 'Bill';
  if (ent === 'InventoryWaitlist' || t.includes('WAITLIST')) return 'Tell';
  if (t.includes('EXPORT')) return 'Retry';
  return 'Open';
};

const ICON_FOR = (item: any): { bg: string; color: string; icon: keyof typeof Feather.glyphMap } => {
  const t = String(item.type || '').toUpperCase();
  const ent = String(item.entityType || '');
  if (t.includes('DISCOUNT') || t.includes('APPROV')) return { bg: 'bg-[#EEECFF]', color: '#5B4BFF', icon: 'tag' };
  if (ent === 'FollowUp' || t.includes('FOLLOW')) return { bg: 'bg-[#FDF3E3]', color: '#B45309', icon: 'phone' };
  if (t.includes('RESERV') || t.includes('HOLD')) return { bg: 'bg-[#FDECEC]', color: '#D93025', icon: 'lock' };
  if (ent === 'InventoryWaitlist') return { bg: 'bg-[#E8F8EE]', color: '#15803D', icon: 'bell' };
  if (t.includes('EXPORT')) return { bg: 'bg-[#FDECEC]', color: '#D93025', icon: 'download' };
  return { bg: 'bg-[#FDF3E3]', color: '#B45309', icon: 'zap' };
};

export default function ActionCenterScreen() {
  const router = useRouter();
  const { accessToken, role } = useAuth();
  const [tab, setTab] = useState<FilterTab>('all');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      setLoading(true);
      setErrorMessage(null);
      const res = await opsService.getActionCenter<any>({ accessToken });
      const rows = res.data?.data?.items ?? [];
      setItems(Array.isArray(rows) ? rows : []);
    } catch (error) {
      setErrorMessage(mapApiError(error, { action: 'Load action center' }).message);
      notifyError(error, { fallbackMessage: 'Failed to load action center.' });
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const filtered = useMemo(() => {
    if (tab === 'all') return items;
    return items.filter(it => {
      const text = `${it.type || ''} ${it.entityType || ''} ${it.title || ''}`.toUpperCase();
      if (tab === 'approvals')
        return text.includes('DISCOUNT') || text.includes('APPROV') || text.includes('OLD_PHONE');
      if (tab === 'customers') return text.includes('LEAD') || text.includes('FOLLOW') || text.includes('CUSTOMER');
      return text.includes('STOCK') || text.includes('INVENTORY') || text.includes('EXPORT');
    });
  }, [items, tab]);

  const openItem = async (item: any) => {
    if (!accessToken) return;
    try {
      if (item.type === 'NOTIFICATION' && item.entityId) {
        await notificationsService.markRead(item.entityId, { accessToken });
        notifySuccess('Marked read');
      } else if (item.type === 'EXPORT_RETRY') {
        router.push('/(tabs)/settings/export-jobs');
      } else if (item.type === 'DISCOUNT_APPROVAL' && item.entityId) {
        router.push(`/(tabs)/sales/discountRequest/DiscountRequestProfile?id=${item.entityId}` as any);
      } else if (item.entityType === 'Lead' && item.entityId) {
        router.push(`/(tabs)/crm/leads/LeadProfile?id=${item.entityId}` as any);
      } else if ((item.entityType === 'FollowUp' || item.entityType === 'InventoryWaitlist') && item.meta?.leadId) {
        router.push(`/(tabs)/crm/leads/LeadProfile?id=${item.meta.leadId}` as any);
      } else if (item.entityType === 'CustomerJourney' && item.meta?.customerId) {
        router.push(`/(tabs)/customers/CustomerProfile?id=${item.meta.customerId}` as any);
      } else if (item.type === 'TASK') {
        router.push((role === 'ADMIN' ? '/(tabs)/admin-home/Tasks' : '/(tabs)/manager-home/Tasks') as any);
      }
      await load();
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to open item.' });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
        <Text className={`text-[13px] font-semibold ${M.muted}`}>{items.length} things need you</Text>
        <Text className={`mb-4 text-[28px] font-extrabold ${M.ink}`}>Action center</Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
          {(
            [
              ['all', `All ${items.length}`],
              ['approvals', 'Approvals'],
              ['customers', 'Customers'],
              ['stock', 'Stock'],
            ] as const
          ).map(([key, label]) => (
            <M.MorePill key={key} active={tab === key} label={label} onPress={() => setTab(key)} />
          ))}
        </ScrollView>

        {loading && !items.length ? (
          <ListSkeleton rows={4} showSearch={false} />
        ) : errorMessage && !items.length ? (
          <EmptyStateCard
            actionLabel="Retry"
            description={errorMessage}
            icon="alert-circle"
            iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
            iconColor="#D93025"
            onAction={() => void load()}
            title="Could not load action center"
          />
        ) : filtered.length === 0 ? (
          <EmptyStateCard
            description="All caught up! Nothing pending here."
            icon="check-circle"
            iconBgClassName="bg-[#E8F8EE] dark:bg-emerald-950/50"
            iconColor="#15803D"
            title="Nothing pending"
          />
        ) : (
          <View style={M.soft} className="overflow-hidden rounded-[26px] bg-white dark:bg-gray-900">
            {filtered.map((item, idx) => {
              const badge = ICON_FOR(item);
              const cta = ACTION_LABEL(item);
              return (
                <Pressable
                  key={item.id ?? `${item.type}-${idx}`}
                  onPress={() => void openItem(item)}
                  className={`flex-row items-center px-4 py-3.5 ${
                    idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                  }`}
                >
                  <View className={`mr-3 h-10 w-10 items-center justify-center rounded-full ${badge.bg}`}>
                    <Feather name={badge.icon} size={18} color={badge.color} />
                  </View>
                  <View className="mr-2 min-w-0 flex-1">
                    <Text numberOfLines={1} className={`text-[15px] font-bold ${M.ink}`}>
                      {item.title}
                    </Text>
                    {!!item.subtitle && (
                      <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${M.muted}`}>
                        {item.subtitle}
                      </Text>
                    )}
                  </View>
                  <View className="rounded-full bg-[#EEECFF] px-3.5 py-1.5">
                    <Text className="text-[12px] font-bold text-[#5B4BFF]">{cta}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
