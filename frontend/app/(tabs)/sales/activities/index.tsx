import { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Activity } from '@/types/crm/activity.types';

import { notifyError } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import { CommonHeader } from '@/components/common/CommonHeader';
import activitiesService from '@/services/crm/activities.service';
import { ActivityTimeline } from '@/components/crm/ActivityTimeline';

export default function ActivitiesScreen() {
  const { accessToken } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);

  const load = async () => {
    if (!accessToken) return;
    try {
      const res = await activitiesService.recent<any>({}, { accessToken });
      setActivities((res.data?.data?.activities || []) as Activity[]);
    } catch (error) {
      notifyError(error, { title: 'Failed to load activities' });
      setActivities([]);
    }
  };

  useEffect(() => {
    load();
  }, [accessToken]);

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="CRM Activities" description="Recent CRM activity timeline" />
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        {activities.length === 0 ? (
          <Text className="text-gray-600 dark:text-gray-300">No recent activities.</Text>
        ) : (
          <ActivityTimeline activities={activities} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
