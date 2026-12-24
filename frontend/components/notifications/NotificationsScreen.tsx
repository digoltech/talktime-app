import { useCallback, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { notifyError } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import notificationsService from '@/services/crm/notifications.service';

const unread = (n: any) => !(n.isRead || n.readAt);
const approval = (n: any) => /DISCOUNT|APPROV/i.test(`${n.type} ${n.title}`);
const ink = 'text-[#15121F] dark:text-white';

export function NotificationsScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState('All');

  const load = useCallback(async () => {
    try {
      const res = await notificationsService.list<any>({ limit: 50, page: 1 }, { accessToken });
      setItems(res.data?.data?.items ?? []);
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Could not load notifications' });
    }
  }, [accessToken]);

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

  const open = (n: any) => {
    if (unread(n)) act(notificationsService.markRead(n.id, { accessToken }));
    if (approval(n)) router.push('/(tabs)/sales/discountRequest');
    else if (/FOLLOW/i.test(`${n.type} ${n.title}`)) router.push('/(tabs)/sales/followups');
  };

  const shown = items.filter(n => (filter === 'Unread' ? unread(n) : filter === 'Approvals' ? approval(n) : true));
  const prev = new Date();
  prev.setDate(prev.getDate() - 1);
  const yesterday = prev.toDateString();
  const label = (n: any) => {
    const d = new Date(n.createdAt).toDateString();
    return d === new Date().toDateString() ? 'Today' : d === yesterday ? 'Yesterday' : 'Earlier';
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <ScrollView contentContainerStyle={{ padding: 20 }}>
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
              className={`w-[32%] h-10 rounded-full items-center justify-center ${filter === f ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'}`}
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
              <View className="rounded-3xl bg-white dark:bg-gray-900">
                {list.map(n => (
                  <Pressable key={n.id} onPress={() => open(n)} className="flex-row items-center p-4">
                    <View className="w-10 h-10 mr-3 rounded-full items-center justify-center bg-[#5B4BFF1A]">
                      <Ionicons name={approval(n) ? 'checkmark' : 'notifications-outline'} size={20} color="#5B4BFF" />
                    </View>
                    <View className="flex-1">
                      <Text className={`text-[15px] ${unread(n) ? 'font-extrabold' : 'font-medium'} ${ink}`}>
                        {n.title}
                      </Text>
                      <Text numberOfLines={1} className="text-[13px] text-[#6B6780] dark:text-gray-400">
                        {n.message}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#C3C0D0" />
                  </Pressable>
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
