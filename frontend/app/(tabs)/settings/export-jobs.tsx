import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import usersService from '@/services/users.service';
import { mapApiError } from '@/lib/errors/mapApiError';
import { notifyError, notifySuccess } from '@/lib/toast';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { EmptyStateCard } from '@/components/feedback/EmptyStateCard';
import exportJobsService, { type ExportJob } from '@/services/exportJobs.service';

const QUICK_EXPORTS = [
  { exportType: 'sales', icon: 'file-text' as const, label: 'Bills' },
  { exportType: 'newPhones', icon: 'box' as const, label: 'Stock' },
  { exportType: 'oldPhones', icon: 'repeat' as const, label: 'Old phones' },
  { exportType: 'customers', icon: 'users' as const, label: 'Customers' },
];

export default function DownloadsScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [jobs, setJobs] = useState<ExportJob[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyType, setBusyType] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const load = useCallback(
    async (targetPage = 1, append = false) => {
      if (!accessToken) return;
      try {
        if (append) setLoadingMore(true);
        else setLoading(true);
        setErrorMessage(null);
        const res = await exportJobsService.list<any>({ limit: 20, page: targetPage }, { accessToken });
        const rows = res.data?.data?.jobs ?? res.data?.jobs ?? res.data?.data ?? [];
        const pag = res.data?.data?.pagination ?? res.data?.pagination;
        setPage(targetPage);
        setTotalPages(Math.max(1, Number(pag?.totalPages ?? 1)));
        const list = Array.isArray(rows) ? rows : [];
        setJobs(prev => (append ? [...prev, ...list] : list));
      } catch (error) {
        setErrorMessage(mapApiError(error, { action: 'Load downloads' }).message);
        notifyError(error, { fallbackMessage: 'Failed to load downloads.' });
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [accessToken],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const triggerExport = async (exportType: string, label: string) => {
    if (!accessToken) return;
    try {
      setBusyType(exportType);
      await usersService.post('/exports/jobs', { exportType, format: 'xlsx' }, undefined, { accessToken });
      notifySuccess(`${label} export queued`);
      await load();
    } catch (error) {
      notifyError(error, { fallbackMessage: `Could not start ${label} export.` });
    } finally {
      setBusyType(null);
    }
  };

  const handleDownload = async (job: ExportJob) => {
    if (!accessToken) return;
    try {
      setDownloadingId(job.id);
      const res = await exportJobsService.getById<any>(job.id, { accessToken });
      const file = res.data?.data?.file ?? res.data?.file;
      const url = file?.signedUrl ?? file?.downloadUrl ?? file?.url ?? res.data?.data?.signedUrl;
      if (!url) {
        return notifyError('Download link is not available yet.', { title: 'Not Ready' });
      }
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const a = document.createElement('a');
        a.href = url;
        a.download = job.fileName || `${job.type || 'export'}.xlsx`;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        await Linking.openURL(url);
      }
      notifySuccess('Download started');
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to download file.' });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleRetry = async (jobId: number) => {
    try {
      await exportJobsService.retry(jobId, { accessToken });
      notifySuccess('Export retried');
      await load();
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Could not retry export.' });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <M.MoreHeader
        isDark={isDark}
        onBack={() => router.back()}
        right={
          <M.MoreCircleButton
            accessibilityLabel="New Bills export"
            icon="plus"
            iconColor="#5B4BFF"
            isDark={isDark}
            onPress={() => void triggerExport('sales', 'Bills')}
          />
        }
        title="Downloads"
      />

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40, paddingTop: 4 }}
        showsVerticalScrollIndicator={false}
      >
        <Text className={`mb-4 text-[13px] leading-5 ${M.muted}`}>
          Excel files you asked for. Big files are made in the background, we will notify you.
        </Text>

        {/* Jobs list */}
        {loading && !jobs.length ? (
          <View className="mb-6">
            <ListSkeleton rows={3} showSearch={false} />
          </View>
        ) : errorMessage && !jobs.length ? (
          <View className="mb-6">
            <EmptyStateCard
              actionLabel="Retry"
              description={errorMessage}
              icon="alert-circle"
              iconBgClassName="bg-[#FDECEC] dark:bg-red-950/50"
              iconColor="#D93025"
              onAction={() => void load()}
              title="Could not load downloads"
            />
          </View>
        ) : jobs.length === 0 ? (
          <View className="mb-6">
            <EmptyStateCard
              description="Tap any export card below to generate an Excel report."
              icon="download"
              title="No export files yet"
            />
          </View>
        ) : (
          <View style={M.soft} className="mb-6 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
            {jobs.map((job, idx) => {
              const isDone = job.status === 'COMPLETED';
              const isFailed = job.status === 'FAILED';
              const iconBg = isDone ? 'bg-[#E8F8EE]' : isFailed ? 'bg-[#FDECEC]' : 'bg-[#EEECFF]';
              const iconColor = isDone ? '#15803D' : isFailed ? '#D93025' : '#5B4BFF';
              const iconName = isDone ? 'check' : isFailed ? 'alert-triangle' : 'clock';
              const sub = isDone
                ? `${job.format || 'Excel'} · ready`
                : isFailed
                  ? 'Failed · tap to retry'
                  : `${job.format || 'Excel'} · making…`;

              return (
                <View
                  key={job.id}
                  className={`flex-row items-center px-4 py-3.5 ${
                    idx > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''
                  }`}
                >
                  <View className={`mr-3 h-10 w-10 items-center justify-center rounded-full ${iconBg}`}>
                    <Feather name={iconName} size={17} color={iconColor} />
                  </View>
                  <View className="mr-2 min-w-0 flex-1">
                    <Text numberOfLines={1} className={`text-[15px] font-bold ${M.ink}`}>
                      {job.fileName || job.type}
                    </Text>
                    <Text numberOfLines={1} className={`mt-0.5 text-[12px] ${M.muted}`}>
                      {sub}
                    </Text>
                  </View>
                  {isDone ? (
                    <Pressable
                      disabled={downloadingId === job.id}
                      onPress={() => void handleDownload(job)}
                      className="rounded-full bg-[#EEECFF] px-3.5 py-1.5"
                    >
                      <Text className="text-[12px] font-bold text-[#5B4BFF]">
                        {downloadingId === job.id ? 'Opening…' : 'Download'}
                      </Text>
                    </Pressable>
                  ) : isFailed ? (
                    <Pressable
                      onPress={() => void handleRetry(job.id)}
                      className="rounded-full bg-[#FDECEC] px-3.5 py-1.5"
                    >
                      <Text className="text-[12px] font-bold text-[#D93025]">Retry</Text>
                    </Pressable>
                  ) : (
                    <View className="rounded-full bg-[#F3F2F8] px-3 py-1.5 dark:bg-gray-800">
                      <Text className={`text-[12px] font-bold ${M.muted}`}>{job.progress || 0}%</Text>
                    </View>
                  )}
                </View>
              );
            })}
            {page < totalPages && (
              <Pressable
                disabled={loadingMore}
                onPress={() => void load(page + 1, true)}
                className="border-t border-gray-100 py-3.5 items-center dark:border-gray-800"
              >
                <Text className="text-[13px] font-bold text-[#5B4BFF]">
                  {loadingMore ? 'Loading more…' : 'Load more'}
                </Text>
              </Pressable>
            )}
          </View>
        )}

        <Text className={`mb-3 text-[18px] font-extrabold ${M.ink}`}>Make a new file</Text>
        <View className="flex-row flex-wrap justify-between">
          {QUICK_EXPORTS.map(item => (
            <Pressable
              key={item.exportType}
              disabled={busyType === item.exportType}
              onPress={() => void triggerExport(item.exportType, item.label)}
              style={M.soft}
              className="mb-3 h-[74px] w-[48.5%] flex-row items-center rounded-[22px] bg-white px-4 dark:bg-gray-900"
            >
              <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-[#EEECFF]">
                {busyType === item.exportType ? (
                  <ActivityIndicator size="small" color="#5B4BFF" />
                ) : (
                  <Feather name={item.icon} size={18} color="#5B4BFF" />
                )}
              </View>
              <Text className={`text-[15px] font-bold ${M.ink}`}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
