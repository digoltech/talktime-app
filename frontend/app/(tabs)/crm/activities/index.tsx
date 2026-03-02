import { useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'nativewind';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { Activity } from '@/types/crm/activity.types';

import { notifyError } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import { CrmIndexHeader } from '@/components/crm/CrmIndexHeader';
import { CrmEmptyState } from '@/components/crm/CrmEmptyState';
import activitiesService from '@/services/crm/activities.service';
import { ActivityTimeline } from '@/components/crm/ActivityTimeline';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';

export default function ActivitiesScreen() {
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [activities, setActivities] = useState<Activity[]>([]);
  const [entityFilter, setEntityFilter] = useState<'ALL' | 'Lead' | 'FollowUp' | 'Campaign'>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await activitiesService.recent<any>({}, { accessToken });
      setActivities((res.data?.data?.activities || []) as Activity[]);
    } catch (error) {
      notifyError(error, { title: 'Failed to load activities' });
      setActivities([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [accessToken]);

  const filteredActivities = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return activities.filter(item => {
      if (entityFilter !== 'ALL' && item.entity !== entityFilter) {
        return false;
      }

      if (!normalizedSearch) {
        return true;
      }

      const haystack = [item.activityType, item.entity, item.description, item.customer?.name, item.customer?.phoneNumber]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(normalizedSearch);
    });
  }, [activities, entityFilter, search]);

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CrmIndexHeader
        addAction={{
          button: {
            title: 'Add',
            icon: 'plus',
            disabled: true,
            onPress: () => {},
          },
        }}
        importAction={{
          button: {
            title: 'Import',
            icon: 'upload',
            disabled: true,
            onPress: () => {},
          },
        }}
        exportAction={{
          button: {
            title: 'Export',
            icon: 'download',
            disabled: true,
            onPress: () => {},
          },
        }}
        search={search}
        onSearchChange={setSearch}
        placeholder="Search by activity, entity, customer, or description"
        isDark={isDark}
        filterSlot={
          <View className="mx-4 mb-3 flex-row">
            {(['ALL', 'Lead', 'FollowUp', 'Campaign'] as const).map(option => (
              <Pressable
                key={option}
                onPress={() => setEntityFilter(option)}
                className={`mr-2 rounded-lg px-4 py-3 ${entityFilter === option ? 'bg-violet-600' : 'bg-gray-200 dark:bg-gray-800'}`}
              >
                <Text className={`text-xs font-semibold ${entityFilter === option ? 'text-white' : 'text-gray-800 dark:text-gray-200'}`}>
                  {option}
                </Text>
              </Pressable>
            ))}
          </View>
        }
      />
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        {loading ? (
          <ListSkeleton rows={6} />
        ) : filteredActivities.length === 0 ? (
          <CrmEmptyState
            icon="timeline"
            title="No Recent Activity"
            description="Activity will appear here as leads, follow-ups, and campaigns are updated."
          />
        ) : (
          <ActivityTimeline activities={filteredActivities} />
        )}
      </ScrollView>
    </View>
  );
}
