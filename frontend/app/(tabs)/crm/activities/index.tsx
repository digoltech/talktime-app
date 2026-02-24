import { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Activity } from '@/types/crm/activity.types';

import { notifyError } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import { CrmEmptyState } from '@/components/crm/CrmEmptyState';
import { CommonHeader } from '@/components/common/CommonHeader';
import activitiesService from '@/services/crm/activities.service';
import { ActivityTimeline } from '@/components/crm/ActivityTimeline';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';

export default function ActivitiesScreen() {
  const { accessToken } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);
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

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="CRM Activities" description="Recent CRM activity timeline" />
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        {loading ? (
          <ListSkeleton rows={6} />
        ) : activities.length === 0 ? (
          <CrmEmptyState
            icon="timeline"
            title="No Recent Activity"
            description="Activity will appear here as leads, follow-ups, and campaigns are updated."
          />
        ) : (
          <ActivityTimeline activities={activities} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
