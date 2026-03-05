import { useCallback, useEffect, useMemo, useState } from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useFocusEffect } from 'expo-router';
import { Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import exportJobsService, { type ExportJob } from '@/services/exportJobs.service';
import { SkeletonBlock } from '@/components/feedback/SkeletonBlock';
import { Button } from '@/components/ui/Button';
import { FormModal } from '@/components/common/FormModal';

const STATUS_UI: Record<
  ExportJob['status'],
  { badgeClass: string; icon: keyof typeof FontAwesome.glyphMap; label: string }
> = {
  QUEUED: {
    badgeClass: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
    icon: 'clock-o',
    label: 'Queued',
  },
  PROCESSING: {
    badgeClass: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    icon: 'spinner',
    label: 'Processing',
  },
  COMPLETED: {
    badgeClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
    icon: 'check-circle',
    label: 'Completed',
  },
  FAILED: {
    badgeClass: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
    icon: 'times-circle',
    label: 'Failed',
  },
};

const formatDateTime = (dateString?: string | null) => {
  if (!dateString) return 'N/A';
  return new Date(dateString).toLocaleString('en-US', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: 'short',
  });
};

const formatJobType = (type: string) =>
  type
    .replaceAll('/', ' / ')
    .replaceAll('-', ' ')
    .replaceAll('_', ' ')
    .trim();

export default function ExportJobsScreen() {
  const { accessToken } = useAuth();
  const [jobs, setJobs] = useState<ExportJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyJobId, setBusyJobId] = useState<number | null>(null);
  const [deleteJobId, setDeleteJobId] = useState<number | null>(null);

  const loadJobs = useCallback(
    async (showSkeleton: boolean) => {
      if (!accessToken) {
        setJobs([]);
        setLoading(false);
        return;
      }
      if (showSkeleton) setLoading(true);
      try {
        const response = await exportJobsService.list<any>(undefined, { accessToken });
        setJobs((response?.data?.data || []) as ExportJob[]);
      } catch (error) {
        notifyError(error, { title: 'Failed to load downloads' });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken],
  );

  useEffect(() => {
    void loadJobs(true);
  }, [loadJobs]);

  useFocusEffect(
    useCallback(() => {
      void loadJobs(false);
      const interval = setInterval(() => {
        void loadJobs(false);
      }, 10000);
      return () => clearInterval(interval);
    }, [loadJobs]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadJobs(false);
  };

  const summary = useMemo(
    () => ({
      queued: jobs.filter(job => job.status === 'QUEUED' || job.status === 'PROCESSING').length,
      completed: jobs.filter(job => job.status === 'COMPLETED').length,
      failed: jobs.filter(job => job.status === 'FAILED').length,
    }),
    [jobs],
  );

  const handleOpen = async (jobId: number) => {
    if (!accessToken) return;
    setBusyJobId(jobId);
    try {
      const response = await exportJobsService.getById<any>(jobId, { accessToken });
      const fileUrl = response?.data?.data?.file?.url as string | undefined;
      if (!fileUrl) {
        notifyError('Download link expired or not ready yet');
        return;
      }
      await Linking.openURL(fileUrl);
    } catch (error) {
      notifyError(error, { title: 'Failed to open download' });
    } finally {
      setBusyJobId(null);
    }
  };

  const handleRetry = async (jobId: number) => {
    if (!accessToken) return;
    setBusyJobId(jobId);
    try {
      await exportJobsService.retry(jobId, { accessToken });
      notifySuccess('Retry queued', 'Your export will appear once processed.');
      await loadJobs(false);
    } catch (error) {
      notifyError(error, { title: 'Failed to retry export' });
    } finally {
      setBusyJobId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!accessToken || !deleteJobId) return;
    setBusyJobId(deleteJobId);
    try {
      await exportJobsService.delete(deleteJobId, { accessToken });
      setJobs(prev => prev.filter(job => job.id !== deleteJobId));
      notifySuccess('Deleted', 'Export job removed');
      setDeleteJobId(null);
    } catch (error) {
      notifyError(error, { title: 'Failed to delete export job' });
    } finally {
      setBusyJobId(null);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-gray-50 dark:bg-gray-950"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
    >
      <View className="mb-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
        <Text className="text-base font-semibold text-gray-900 dark:text-white">Download Center</Text>
        <Text className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          Only your export jobs are shown here. Completed and failed jobs also appear in notifications.
        </Text>
        <View className="mt-3 flex-row gap-2">
          <View className="rounded-full bg-blue-50 px-3 py-1 dark:bg-blue-950/40">
            <Text className="text-xs font-semibold text-blue-700 dark:text-blue-300">In progress: {summary.queued}</Text>
          </View>
          <View className="rounded-full bg-emerald-50 px-3 py-1 dark:bg-emerald-950/40">
            <Text className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              Completed: {summary.completed}
            </Text>
          </View>
          <View className="rounded-full bg-red-50 px-3 py-1 dark:bg-red-950/40">
            <Text className="text-xs font-semibold text-red-700 dark:text-red-300">Failed: {summary.failed}</Text>
          </View>
        </View>
      </View>

      {loading ? (
        <View className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
          <SkeletonBlock height={56} rounded="lg" className="mb-3" />
          <SkeletonBlock height={56} rounded="lg" className="mb-3" />
          <SkeletonBlock height={56} rounded="lg" />
        </View>
      ) : jobs.length === 0 ? (
        <View className="items-center rounded-2xl border border-gray-200 bg-white p-10 dark:border-gray-800 dark:bg-gray-900">
          <FontAwesome name="download" size={22} color="#9CA3AF" />
          <Text className="mt-3 text-sm font-semibold text-gray-900 dark:text-white">No exports yet</Text>
          <Text className="mt-1 text-center text-xs text-gray-500 dark:text-gray-400">
            Start any export from dashboards, lists, or analytics and it will show here.
          </Text>
        </View>
      ) : (
        <View className="gap-3">
          {jobs.map(job => {
            const ui = STATUS_UI[job.status];
            const showRetry = job.status === 'FAILED';
            const showOpen = job.status === 'COMPLETED';
            return (
              <View
                key={job.id}
                className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900"
              >
                <View className="flex-row items-start justify-between">
                  <View className="mr-2 flex-1">
                    <Text className="text-sm font-semibold text-gray-900 dark:text-white" numberOfLines={1}>
                      {formatJobType(job.type)}
                    </Text>
                    <Text className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Job #{job.id} • {job.format}
                    </Text>
                  </View>
                  <View className={`rounded-full px-2 py-1 ${ui.badgeClass}`}>
                    <Text className="text-[11px] font-semibold">
                      <FontAwesome name={ui.icon} size={11} /> {ui.label}
                    </Text>
                  </View>
                </View>

                <View className="mt-3 flex-row justify-between">
                  <Text className="text-xs text-gray-500 dark:text-gray-400">Created: {formatDateTime(job.createdAt)}</Text>
                  <Text className="text-xs text-gray-500 dark:text-gray-400">Progress: {job.progress || 0}%</Text>
                </View>

                {job.error ? (
                  <Text className="mt-2 text-xs text-red-600 dark:text-red-400" numberOfLines={2}>
                    {job.error}
                  </Text>
                ) : null}

                {!!job.fileName && (
                  <Text className="mt-2 text-xs text-gray-600 dark:text-gray-300" numberOfLines={1}>
                    File: {job.fileName}
                  </Text>
                )}

                <View className="mt-3 flex-row gap-2">
                  {showRetry ? (
                    <View className="flex-1">
                      <Button
                        title={busyJobId === job.id ? 'Retrying...' : 'Retry'}
                        variant="outline"
                        size="small"
                        onPress={() => {
                          void handleRetry(job.id);
                        }}
                        disabled={busyJobId === job.id}
                      />
                    </View>
                  ) : null}
                  {showOpen ? (
                    <View className="flex-1">
                      <Button
                        title={busyJobId === job.id ? 'Opening...' : 'Open Download'}
                        variant="success"
                        size="small"
                        onPress={() => {
                          void handleOpen(job.id);
                        }}
                        disabled={busyJobId === job.id}
                      />
                    </View>
                  ) : null}
                  <View className="flex-1">
                    <Button
                      title={busyJobId === job.id ? 'Deleting...' : 'Delete'}
                      variant="danger"
                      size="small"
                      onPress={() => setDeleteJobId(job.id)}
                      disabled={busyJobId === job.id}
                    />
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}

      <Pressable
        onPress={() => void loadJobs(false)}
        className="mt-4 items-center rounded-xl border border-gray-200 bg-white py-3 dark:border-gray-700 dark:bg-gray-900"
      >
        <Text className="text-xs font-semibold text-indigo-600 dark:text-indigo-300">Refresh jobs</Text>
      </Pressable>

      <FormModal
        visible={deleteJobId !== null}
        title="Delete Export Job"
        description="This removes the job from Download Center. If file exists, it will be deleted from storage too."
        onClose={() => setDeleteJobId(null)}
      >
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Button title="Cancel" variant="outline" size="small" onPress={() => setDeleteJobId(null)} />
          </View>
          <View className="flex-1">
            <Button
              title={busyJobId === deleteJobId ? 'Deleting...' : 'Delete'}
              variant="danger"
              size="small"
              onPress={() => {
                void handleDeleteConfirm();
              }}
              disabled={busyJobId === deleteJobId}
            />
          </View>
        </View>
      </FormModal>
    </ScrollView>
  );
}
