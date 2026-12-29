import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { notifyError } from '@/lib/toast';
import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import usersService from '@/services/users.service';

const FILTERS = ['All', 'Bills', 'Stock', 'Staff', 'Settings'] as const;

export default function ChangeHistoryScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      if (!accessToken) return;
      let active = true;
      setLoading(true);
      usersService
        .get<any>('/audit-logs', { params: { limit: 40, page: 1 } }, { accessToken })
        .catch(() => usersService.get<any>('/activities', { params: { limit: 40, page: 1 } }, { accessToken }))
        .then(res => {
          if (!active) return;
          const rows =
            res.data?.logs ??
            res.data?.auditLogs ??
            res.data?.activities ??
            res.data?.data?.items ??
            res.data?.data ??
            [];
          setLogs(Array.isArray(rows) ? rows : []);
        })
        .catch(error => {
          if (active) notifyError(error, { fallbackMessage: 'Failed to load change history.' });
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [accessToken]),
  );

  const filtered = useMemo(() => {
    if (filter === 'All') return logs;
    return logs.filter(item => {
      const hay = `${item.entity || ''} ${item.action || ''}`.toUpperCase();
      if (filter === 'Bills') return hay.includes('SALE') || hay.includes('DISCOUNT');
      if (filter === 'Stock') return hay.includes('PHONE') || hay.includes('INVENTORY');
      if (filter === 'Staff') return hay.includes('USER') || hay.includes('LOGIN');
      return hay.includes('RULE') || hay.includes('SETTING') || hay.includes('STORE');
    });
  }, [filter, logs]);

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <M.MoreHeader
        isDark={isDark}
        onBack={() => router.back()}
        right={
          <M.MoreCircleButton
            accessibilityLabel="Filter history"
            icon="filter"
            iconColor="#5B4BFF"
            isDark={isDark}
            onPress={() => setFilter('All')}
          />
        }
        title="Change history"
      />

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40, paddingTop: 4 }}
        showsVerticalScrollIndicator={false}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
          {FILTERS.map(f => (
            <M.MorePill key={f} active={filter === f} label={f} onPress={() => setFilter(f)} />
          ))}
        </ScrollView>

        <View style={M.soft} className="mb-4 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
          {loading ? (
            <ActivityIndicator size="small" color="#5B4BFF" className="my-8" />
          ) : filtered.length === 0 ? (
            <Text className={`p-6 text-center text-[13px] ${M.muted}`}>No activity recorded yet.</Text>
          ) : (
            filtered.map((item, idx) => {
              const act = String(item.action || '').toUpperCase();
              const isDel = act.includes('DELETE') || act.includes('REMOVE');
              const isRule = act.includes('RULE') || act.includes('SETTING');
              const isLogin = act.includes('LOGIN');
              const iconBg = isDel
                ? 'bg-[#FDECEC]'
                : isRule
                  ? 'bg-[#FDF3E3]'
                  : isLogin
                    ? 'bg-[#F3F2F8]'
                    : 'bg-[#EEECFF]';
              const iconColor = isDel ? '#D93025' : isRule ? '#B45309' : isLogin ? '#15121F' : '#5B4BFF';
              const iconName: keyof typeof Feather.glyphMap = isDel
                ? 'trash-2'
                : isRule
                  ? 'settings'
                  : isLogin
                    ? 'lock'
                    : 'edit-2';
              const actor = item.user?.name?.split(' ')[0] || 'System';
              const actionText = String(item.action || 'Updated')
                .replace(/_/g, ' ')
                .toLowerCase();
              const timeStr = item.createdAt
                ? new Date(item.createdAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
                : '';

              return (
                <View
                  key={item.id ?? idx}
                  className={`flex-row items-center px-4 py-3.5 ${
                    idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                  }`}
                >
                  <View className={`mr-3 h-10 w-10 items-center justify-center rounded-full ${iconBg}`}>
                    <Feather name={iconName} size={17} color={iconColor} />
                  </View>
                  <View className="mr-2 min-w-0 flex-1">
                    <Text numberOfLines={1} className={`text-[15px] font-bold ${M.ink}`}>
                      {actor} · {actionText}
                    </Text>
                    <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${M.muted}`}>
                      {[item.entity, item.entityId ? `#${item.entityId}` : ''].filter(Boolean).join(' ')}
                    </Text>
                  </View>
                  <Text className={`text-[12px] font-medium ${M.muted}`}>{timeStr}</Text>
                </View>
              );
            })
          )}
        </View>

        <Text className={`text-center text-[12px] ${M.muted}`}>Owner and manager can see who changed what.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
