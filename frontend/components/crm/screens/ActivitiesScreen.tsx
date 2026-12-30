import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';

import { notifyError } from '@/lib/toast';
import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import { mapApiError } from '@/lib/errors/mapApiError';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import activitiesService from '@/services/crm/activities.service';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';

type Cat = 'ALL' | 'BILLS' | 'CALLS' | 'LEADS' | 'MESSAGES';

const CAT_TABS: { id: Cat; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'BILLS', label: 'Bills' },
  { id: 'CALLS', label: 'Calls' },
  { id: 'LEADS', label: 'Leads' },
  { id: 'MESSAGES', label: 'Messages' },
];

const iconForActivity = (act: any): { bg: string; color: string; icon: keyof typeof Feather.glyphMap } => {
  const ent = String(act.entity || '').toUpperCase();
  const type = String(act.activityType || '').toUpperCase();
  if (type.includes('WON') || type.includes('SALE') || ent === 'SALE') {
    return { bg: 'bg-[#E8F8EE]', color: '#15803D', icon: 'check' };
  }
  if (ent === 'FOLLOWUP' || type.includes('CALL') || type.includes('FOLLOW')) {
    return { bg: 'bg-[#EEECFF]', color: '#5B4BFF', icon: 'phone' };
  }
  if (type.includes('DISCOUNT')) return { bg: 'bg-[#FDF3E3]', color: '#B45309', icon: 'tag' };
  if (ent === 'CAMPAIGN' || type.includes('CAMPAIGN') || type.includes('WHATSAPP')) {
    return { bg: 'bg-[#EEECFF]', color: '#5B4BFF', icon: 'send' };
  }
  if (type.includes('OLD_PHONE') || type.includes('EXCHANGE')) {
    return { bg: 'bg-[#FDF3E3]', color: '#B45309', icon: 'repeat' };
  }
  return { bg: 'bg-[#FDECEC]', color: '#D93025', icon: 'zap' };
};

const categoryOf = (act: any): Cat => {
  const ent = String(act.entity || '').toUpperCase();
  const type = String(act.activityType || '').toUpperCase();
  if (ent === 'SALE' || type.includes('SALE') || type.includes('BILL')) return 'BILLS';
  if (ent === 'FOLLOWUP' || type.includes('CALL') || type.includes('FOLLOW')) return 'CALLS';
  if (ent === 'CAMPAIGN' || type.includes('CAMPAIGN') || type.includes('WHATSAPP') || type.includes('MESSAGE')) {
    return 'MESSAGES';
  }
  return 'LEADS';
};

const formatStamp = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const todayStr = new Date().toDateString();
  if (d.toDateString() === todayStr) {
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }
  return d.toLocaleDateString('en-US', { weekday: 'short' });
};

const humanTitle = (act: any) => {
  const actor = act.createdBy?.name || act.customer?.name || '';
  const type = String(act.activityType || 'ACTIVITY')
    .toLowerCase()
    .replaceAll('_', ' ');
  const cleanType = type.charAt(0).toUpperCase() + type.slice(1);
  return actor && act.createdBy?.name ? `${act.createdBy.name} · ${cleanType}` : cleanType;
};

export function ActivitiesScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [cat, setCat] = useState<Cat>('ALL');
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(
    async (quiet = false) => {
      if (!accessToken) return;
      try {
        if (!quiet) setLoading(true);
        setErrorMessage(null);
        const res = await activitiesService.recent<any>({}, { accessToken });
        setActivities(C.asList(res.data, ['activities', 'items']));
      } catch (error) {
        setErrorMessage(mapApiError(error, { action: 'Load activities' }).message);
        notifyError(error, { fallbackMessage: 'Failed to load activities.' });
        setActivities([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken],
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter(act => {
      if (cat !== 'ALL' && categoryOf(act) !== cat) return false;
      if (!q) return true;
      return [act.activityType, act.entity, act.description, act.customer?.name, act.createdBy?.name]
        .filter(Boolean)
        .some(v => String(v).toLowerCase().includes(q));
    });
  }, [activities, cat, search]);

  const sections = useMemo(() => {
    const todayStr = new Date().toDateString();
    const yest = new Date();
    yest.setDate(yest.getDate() - 1);
    const yestStr = yest.toDateString();

    const groups: Record<'Earlier' | 'Today' | 'Yesterday', any[]> = { Earlier: [], Today: [], Yesterday: [] };
    for (const item of filtered) {
      const dStr = item.createdAt ? new Date(item.createdAt).toDateString() : '';
      if (dStr === todayStr) groups.Today.push(item);
      else if (dStr === yestStr) groups.Yesterday.push(item);
      else groups.Earlier.push(item);
    }
    return (['Today', 'Yesterday', 'Earlier'] as const)
      .filter(k => groups[k].length > 0)
      .map(k => [k, groups[k]] as const);
  }, [filtered]);

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <C.MoreHeader
        isDark={isDark}
        onBack={() => router.back()}
        right={
          <C.MoreCircleButton
            accessibilityLabel="Filter activities"
            icon={searchOpen ? 'x' : 'filter'}
            iconColor="#5B4BFF"
            isDark={isDark}
            onPress={() => {
              if (searchOpen) setSearch('');
              setSearchOpen(s => !s);
            }}
          />
        }
        title="Activity"
      />

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40, paddingTop: 4 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load(true);
            }}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {searchOpen && (
          <View style={C.soft} className="mb-3 h-12 flex-row items-center rounded-full bg-white px-4 dark:bg-gray-900">
            <Feather name="search" size={17} color="#9A96AE" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search customer, staff, or event"
              placeholderTextColor="#9A96AE"
              style={{ minWidth: 0 }}
              className={`ml-2.5 flex-1 text-[14px] ${C.ink}`}
            />
          </View>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
          {CAT_TABS.map(t => (
            <C.MorePill key={t.id} active={cat === t.id} label={t.label} onPress={() => setCat(t.id)} />
          ))}
        </ScrollView>

        {loading && !activities.length ? (
          <ListSkeleton rows={4} showSearch={false} />
        ) : errorMessage && !activities.length ? (
          <EmptyStateCard
            actionLabel="Retry"
            description={errorMessage}
            icon="alert-circle"
            iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
            iconColor="#D93025"
            onAction={() => void load(false)}
            title="Could not load activity"
          />
        ) : sections.length === 0 ? (
          <View style={C.soft} className="items-center rounded-[24px] bg-white p-8 dark:bg-gray-900">
            <Feather name="activity" size={28} color="#9A96AE" />
            <Text className={`mt-3 text-[15px] font-bold ${C.ink}`}>No recent activity</Text>
            <Text className={`mt-1 text-center text-[12px] ${C.muted}`}>
              Leads, follow-ups, sales, and campaigns appear here as they happen.
            </Text>
          </View>
        ) : (
          sections.map(([label, rows]) => (
            <View key={label} className="mb-5">
              <Text className={`mb-2.5 text-[19px] font-extrabold ${C.ink}`}>{label}</Text>
              <View style={C.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
                {rows.map((act, idx) => {
                  const tone = iconForActivity(act);
                  const subtitle = [act.customer?.name, act.description].filter(Boolean).join(' · ') || act.entity;
                  return (
                    <View
                      key={act.id ?? idx}
                      className={`flex-row items-center px-4 py-3.5 ${
                        idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                      }`}
                    >
                      <View className={`mr-3.5 h-10 w-10 items-center justify-center rounded-full ${tone.bg}`}>
                        <Feather name={tone.icon} size={17} color={tone.color} />
                      </View>
                      <View className="mr-2 min-w-0 flex-1">
                        <Text numberOfLines={1} className={`text-[14px] font-extrabold ${C.ink}`}>
                          {humanTitle(act)}
                        </Text>
                        <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${C.muted}`}>
                          {subtitle}
                        </Text>
                      </View>
                      <Text className={`text-[12px] font-semibold ${C.muted}`}>{formatStamp(act.createdAt)}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
