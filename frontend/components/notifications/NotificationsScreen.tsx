import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { notifyError } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import notificationsService from '@/services/crm/notifications.service';
import {
  isApprovalNotification,
  isNotificationUnread,
  presentNotification,
  type RawNotification,
} from '@/components/notifications/notificationMapper';

const ink = 'text-[#15121F] dark:text-white';

const formatShortTime = (value?: string) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

export function NotificationsScreen() {
  const router = useRouter();
  const { accessToken, role } = useAuth();
  const [items, setItems] = useState<RawNotification[]>([]);
  const [filter, setFilter] = useState('All');

  const load = useCallback(async () => {
    try {
      const isManager = role === 'ADMIN' || role === 'STORE_MANAGER';
      const [notifRes, discountRes, oldRes] = await Promise.all([
        notificationsService.list<any>({ limit: 50, page: 1 }, { accessToken }),
        isManager
          ? notificationsService
              .get<any>('/discountRequests', { params: { limit: 10, status: 'PENDING' } }, { accessToken })
              .catch(() => null)
          : Promise.resolve(null),
        isManager
          ? notificationsService
              .get<any>('/oldPhones', { params: { limit: 10, page: 1, purchaseStatus: 'PENDING' } }, { accessToken })
              .catch(() => null)
          : Promise.resolve(null),
      ]);

      const baseItems: RawNotification[] = notifRes.data?.data?.items ?? [];
      if (!isManager) {
        setItems(baseItems);
        return;
      }

      const existingKeys = new Set(baseItems.map(n => `${n.entity || ''}:${n.entityId || ''}:${n.type || ''}`));
      const synthetic: RawNotification[] = [];

      const pendingDiscounts: any[] = discountRes?.data?.discountRequests ?? [];
      for (const d of pendingDiscounts) {
        if (!existingKeys.has(`DiscountRequest:${d.id}:DISCOUNT_REQUEST`)) {
          synthetic.push({
            createdAt: d.createdAt || new Date().toISOString(),
            entity: 'DiscountRequest',
            entityId: d.id,
            id: -100000 - Number(d.id),
            isRead: false,
            message: `${d.employee?.name || 'Staff'} requested a discount for ${d.customerName || 'customer'}`,
            read: false,
            title: 'Discount needed to approve',
            type: 'DISCOUNT_REQUEST',
          });
        }
      }

      const pendingOldRaw: any[] = oldRes?.data?.oldPhones ?? [];
      const pendingOldFull = await Promise.all(
        pendingOldRaw.map(p =>
          notificationsService
            .get<any>(`/oldPhones/${p.id}`, undefined, { accessToken })
            .then(r => r.data?.oldPhone ?? p)
            .catch(() => p),
        ),
      );
      for (const p of pendingOldFull) {
        const hasPrice = Number(p.pricingMin || 0) > 0 || Number(p.pricingMax || 0) > 0;
        if (!hasPrice && !existingKeys.has(`OldPhone:${p.id}:OLD_PHONE_ADDED`)) {
          synthetic.push({
            createdAt: p.createdAt || new Date().toISOString(),
            entity: 'OldPhone',
            entityId: p.id,
            id: -200000 - Number(p.id),
            isRead: false,
            message: `${p.brand} ${p.model} needs pricing`,
            read: false,
            title: 'Old phone needed to approve',
            type: 'OLD_PHONE_ADDED',
          });
        }
      }

      setItems([...synthetic, ...baseItems]);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Could not load notifications' });
    }
  }, [accessToken, role]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const act = async (request: Promise<unknown>) => {
    try {
      await request;
      await load();
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Could not update notifications' });
    }
  };

  const open = (n: RawNotification) => {
    const presented = presentNotification(n, role);
    if (isNotificationUnread(n) && n.id > 0) {
      setItems(prev => prev.map(item => (item.id === n.id ? { ...item, isRead: true, read: true } : item)));
      void notificationsService.markRead(n.id, { accessToken }).catch(() => undefined);
    }
    if (presented.route) {
      router.push(presented.route as any);
    }
  };

  const shown = items.filter(n =>
    filter === 'Unread' ? isNotificationUnread(n) : filter === 'Approvals' ? isApprovalNotification(n) : true,
  );
  const prev = new Date();
  prev.setDate(prev.getDate() - 1);
  const yesterday = prev.toDateString();
  const label = (n: RawNotification) => {
    if (!n.createdAt) return 'Earlier';
    const d = new Date(n.createdAt).toDateString();
    return d === new Date().toDateString() ? 'Today' : d === yesterday ? 'Yesterday' : 'Earlier';
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 110 }}>
        <View className="flex-row items-center justify-between mb-4">
          <Pressable
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            className="w-11 h-11 rounded-full items-center justify-center bg-white dark:bg-gray-800"
          >
            <Ionicons name="chevron-back" size={20} color="#5B4BFF" />
          </Pressable>
          <Text className={`text-lg font-bold ${ink}`}>Notifications</Text>
          <Pressable onPress={() => act(notificationsService.markAllRead({ accessToken }))}>
            <Text className="font-bold text-[#5B4BFF]">Read all</Text>
          </Pressable>
        </View>
        <View className="flex-row justify-between">
          {['All', 'Unread', 'Approvals'].map(f => (
            <Pressable
              key={f}
              onPress={() => setFilter(f)}
              className={`w-[32%] h-10 rounded-full items-center justify-center ${
                filter === f ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
              }`}
            >
              <Text className={`text-[13px] font-bold ${filter === f ? 'text-white' : ink}`}>{f}</Text>
            </Pressable>
          ))}
        </View>
        {shown.length === 0 && <Text className="mt-6 text-center text-[#6B6780]">No notifications</Text>}
        {['Today', 'Yesterday', 'Earlier'].map(group => {
          const list = shown.filter(n => label(n) === group);
          if (!list.length) return null;
          return (
            <View key={group}>
              <Text className={`mt-4 mb-3 text-xl font-extrabold ${ink}`}>{group}</Text>
              <View className="rounded-3xl bg-white dark:bg-gray-900 overflow-hidden">
                {list.map((n, idx) => {
                  const presented = presentNotification(n, role);
                  const unreadItem = isNotificationUnread(n);
                  return (
                    <Pressable
                      key={n.id}
                      onPress={() => open(n)}
                      className={`flex-row items-center p-4 ${
                        idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                      }`}
                    >
                      <View className="w-10 h-10 mr-3 rounded-full items-center justify-center bg-[#5B4BFF1A]">
                        <Ionicons name={presented.icon} size={20} color="#5B4BFF" />
                        {unreadItem && (
                          <View className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#5B4BFF]" />
                        )}
                      </View>
                      <View className="flex-1 min-w-0 mr-2">
                        <View className="flex-row items-center justify-between">
                          <Text
                            numberOfLines={1}
                            className={`flex-1 mr-2 text-[15px] ${unreadItem ? 'font-extrabold' : 'font-semibold'} ${ink}`}
                          >
                            {presented.title}
                          </Text>
                          <Text className="text-[11px] font-semibold text-[#8A869E]">
                            {formatShortTime(n.createdAt)}
                          </Text>
                        </View>
                        <Text numberOfLines={2} className="mt-0.5 text-[13px] text-[#6B6780] dark:text-gray-400">
                          {presented.subtitle}
                        </Text>
                        <Text className="mt-1 text-[11px] font-bold text-[#5B4BFF]">{presented.reasonTag}</Text>
                      </View>
                      {!!presented.route && <Ionicons name="chevron-forward" size={18} color="#C3C0D0" />}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
