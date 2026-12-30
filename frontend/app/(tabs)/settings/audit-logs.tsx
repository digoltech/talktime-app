import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { ScrollView, Text, View } from 'react-native';
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { notifyError } from '@/lib/toast';
import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import usersService from '@/services/users.service';
import { mapApiError } from '@/lib/errors/mapApiError';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';

const FILTERS = ['All', 'Bills', 'Stock', 'Staff', 'Settings'] as const;

export default function ChangeHistoryScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [logs, setLogs] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadLogs = useCallback(
    (targetPage = 1, append = false) => {
      if (!accessToken) return;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setErrorMessage(null);
      usersService
        .get<any>('/audit-logs', { params: { limit: 25, page: targetPage } }, { accessToken })
        .catch(() => usersService.get<any>('/activities', { params: { limit: 25, page: targetPage } }, { accessToken }))
        .then(res => {
          const rows =
            res.data?.logs ??
            res.data?.auditLogs ??
            res.data?.activities ??
            res.data?.data?.items ??
            res.data?.data ??
            [];
          const nextTotalPages = Math.max(1, Number(res.data?.totalPages ?? res.data?.pagination?.totalPages ?? 1));
          setPage(targetPage);
          setTotalPages(nextTotalPages);
          setLogs(prev => (append ? [...prev, ...(Array.isArray(rows) ? rows : [])] : Array.isArray(rows) ? rows : []));
        })
        .catch(error => {
          setErrorMessage(mapApiError(error, { action: 'Load change history' }).message);
          notifyError(error, { fallbackMessage: 'Failed to load change history.' });
        })
        .finally(() => {
          setLoading(false);
          setLoadingMore(false);
        });
    },
    [accessToken],
  );

  useFocusEffect(
    useCallback(() => {
      loadLogs(1, false);
    }, [loadLogs]),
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

        {loading && !logs.length ? (
          <ListSkeleton rows={4} showSearch={false} />
        ) : errorMessage && !logs.length ? (
          <View className="mb-4">
            <EmptyStateCard
              actionLabel="Retry"
              description={errorMessage}
              icon="alert-circle"
              iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
              iconColor="#D93025"
              onAction={() => loadLogs()}
              title="Could not load change history"
            />
          </View>
        ) : filtered.length === 0 ? (
          <View className="mb-4">
            <EmptyStateCard
              actionLabel={filter !== 'All' ? 'Show all' : undefined}
              description={filter !== 'All' ? 'No entries match this filter.' : 'Audit trail entries appear here.'}
              icon="clock"
              onAction={filter !== 'All' ? () => setFilter('All') : undefined}
              title="No activity recorded yet"
            />
          </View>
        ) : (
          <View style={M.soft} className="mb-4 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            {filtered.map((item, idx) => {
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
            })}
            {page < totalPages && (
              <View className="border-t border-gray-100 py-3 items-center dark:border-gray-800">
                <Text
                  onPress={() => !loadingMore && loadLogs(page + 1, true)}
                  className="text-[13px] font-bold text-[#5B4BFF]"
                >
                  {loadingMore ? 'Loading more…' : 'Load more'}
                </Text>
              </View>
            )}
          </View>
        )}

        <Text className={`text-center text-[12px] ${M.muted}`}>Owner and manager can see who changed what.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
