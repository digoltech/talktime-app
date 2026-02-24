import { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { InAppNotification } from '@/types/crm/notification.types';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { CrmEmptyState } from '@/components/crm/CrmEmptyState';
import { CommonHeader } from '@/components/common/CommonHeader';
import notificationsService from '@/services/crm/notifications.service';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';

export default function SalesNotificationsScreen() {
  const { accessToken } = useAuth();
  const [items, setItems] = useState<InAppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await notificationsService.list<any>({ limit: 50, page: 1 }, { accessToken });
      setItems((res.data?.data?.items || []) as InAppNotification[]);
    } catch (error) {
      notifyError(error, { title: 'Failed to load notifications' });
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [accessToken]);

  const markRead = async (id: number) => {
    if (!accessToken) return;
    try {
      await notificationsService.markRead(id, { accessToken });
      setItems(prev => prev.map(i => (i.id === id ? { ...i, read: true } : i)));
    } catch (error) {
      notifyError(error, { title: 'Failed to mark read' });
    }
  };

  const markAll = async () => {
    if (!accessToken) return;
    try {
      await notificationsService.markAllRead({ accessToken });
      setItems(prev => prev.map(i => ({ ...i, read: true })));
      notifySuccess('All notifications marked read');
    } catch (error) {
      notifyError(error, { title: 'Failed to mark all read' });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="Notifications" description="CRM reminders and updates" />
      <View className="px-4 pb-3">
        <Pressable onPress={markAll} className="bg-violet-600 rounded-lg py-3">
          <Text className="text-center text-white font-semibold">Mark All Read</Text>
        </Pressable>
      </View>
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        {loading ? (
          <ListSkeleton rows={5} />
        ) : items.length === 0 ? (
          <CrmEmptyState
            icon="notifications-none"
            title="No Notifications"
            description="You are all caught up. New CRM reminders and updates will appear here."
          />
        ) : (
          items.map(item => (
            <Pressable
              key={item.id}
              onPress={() => markRead(item.id)}
              className={`rounded-xl p-4 border mb-3 ${item.read ? 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800' : 'bg-violet-50 dark:bg-violet-950/30 border-violet-200 dark:border-violet-800'}`}
            >
              <Text className="text-sm font-semibold text-gray-900 dark:text-white">{item.title}</Text>
              <Text className="text-sm text-gray-600 dark:text-gray-300 mt-1">{item.message}</Text>
              <Text className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                {new Date(item.createdAt).toLocaleString()}
              </Text>
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
