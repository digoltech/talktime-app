import { useState } from 'react';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Linking, Pressable, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { notifyError, notifySuccess } from '@/lib/toast';
import { FormModal } from '@/components/common/FormModal';
import { createCrudService } from '@/services/core/request';

type ExportFormat = 'csv' | 'xlsx' | 'json';

type AdminExportModalProps = {
  buttonLabel?: string;
  endpoint: string;
  filters?: Record<string, unknown>;
  disabled?: boolean;
  description?: string;
  fullWidth?: boolean;
  icon?: keyof typeof FontAwesome.glyphMap;
  title?: string;
  /** Custom button that opens the modal; replaces the default one */
  trigger?: (open: () => void) => React.ReactNode;
};

const crud = createCrudService('Export failed');

export function AdminExportModal({
  buttonLabel = 'Export',
  description = 'Current screen filters will be applied.',
  disabled = false,
  endpoint,
  filters,
  fullWidth = false,
  icon = 'download',
  title = 'Export Data',
  trigger,
}: AdminExportModalProps) {
  const { accessToken, role, storeId } = useAuth();
  const [visible, setVisible] = useState(false);
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [exporting, setExporting] = useState(false);
  const isAnalyticsExport = endpoint.startsWith('/salesAnalytics/') || endpoint.startsWith('/crm/analytics/');
  const resolvedButtonLabel =
    !isAnalyticsExport || role === 'ADMIN'
      ? buttonLabel
      : role === 'EMPLOYEE'
        ? 'Export My Analytics'
        : 'Export Store Analytics';
  const scopeNote =
    !isAnalyticsExport || role === 'ADMIN'
      ? ''
      : role === 'EMPLOYEE'
        ? ' Scope: this export includes only your own analytics data.'
        : ` Scope: this export includes only store-wide analytics for Store #${storeId || 'N/A'}.`;
  const resolvedDescription = `${description}${scopeNote}`;
  const scopeBadgeLabel =
    !isAnalyticsExport || role === 'ADMIN' ? null : role === 'EMPLOYEE' ? 'My Analytics' : `Store #${storeId || 'N/A'}`;

  const onExport = async () => {
    if (!accessToken) return;
    setExporting(true);
    try {
      const hasAsyncRows = Array.isArray(filters?.rows) && filters.rows.length > 0;
      if (hasAsyncRows) {
        try {
          const asyncPayload = {
            exportType: endpoint,
            filters: {
              ...(filters || {}),
              filePrefix: endpoint.replace(/\//g, '-').replace(/^-+/, ''),
            },
            format,
          };

          const jobResponse = await crud.post<any>('/exports/jobs', asyncPayload, undefined, {
            accessToken,
            context: { action: 'Queue export failed', endpoint: '/exports/jobs' },
          });

          const jobId = Number(jobResponse?.data?.data?.jobId || 0);
          if (jobId > 0) {
            notifySuccess('Export queued', 'Preparing file in background...');
            const startedAt = Date.now();
            let fileUrl: string | null = null;

            while (Date.now() - startedAt < 120000) {
              await new Promise(resolve => setTimeout(resolve, 2500));
              const statusResponse = await crud.get<any>(`/exports/jobs/${jobId}`, undefined, {
                accessToken,
                context: { action: 'Load export status failed', endpoint: `/exports/jobs/${jobId}` },
              });
              const statusData = statusResponse?.data?.data;
              if (statusData?.status === 'FAILED') {
                throw new Error(statusData?.error || 'Export job failed');
              }
              if (statusData?.status === 'COMPLETED' && statusData?.file?.url) {
                fileUrl = statusData.file.url;
                break;
              }
            }

            if (fileUrl) {
              await Linking.openURL(fileUrl);
              notifySuccess('Export ready', 'Download link opened');
              setVisible(false);
              return;
            }
          }
        } catch {
          // Backward-compatible fallback to synchronous export response.
        }
      }

      const response = await crud.post<any>(
        endpoint,
        {
          ...(filters || {}),
          format,
        },
        undefined,
        { accessToken, context: { action: 'Export failed', endpoint } },
      );

      const data = response?.data?.data;
      if (!data?.contentBase64 || !data?.fileName) {
        throw new Error('Invalid export response');
      }

      const filePath = `${FileSystem.cacheDirectory}${data.fileName}`;
      await FileSystem.writeAsStringAsync(filePath, data.contentBase64, { encoding: 'base64' });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(filePath, {
          dialogTitle: 'Export Data',
          mimeType: data.mimeType || undefined,
        });
      }

      notifySuccess('Export complete', `Rows exported: ${data.totalRows || 0}`);
      setVisible(false);
    } catch (error) {
      notifyError(error, { title: 'Export failed' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      {trigger ? (
        trigger(() => setVisible(true))
      ) : (
        <Button
          title={resolvedButtonLabel}
          icon={icon}
          variant="success"
          size="small"
          onPress={() => setVisible(true)}
          disabled={disabled}
          style={fullWidth ? { width: '100%' } : undefined}
        />
      )}

      <FormModal visible={visible} title={title} description={resolvedDescription} onClose={() => setVisible(false)}>
        {scopeBadgeLabel && (
          <View className="mb-4 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 dark:border-violet-800 dark:bg-violet-900/20">
            <Text className="text-[11px] font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">
              Fixed Scope
            </Text>
            <Text className="mt-1 text-xs text-violet-700 dark:text-violet-300">{scopeBadgeLabel}</Text>
          </View>
        )}

        <View className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <View className="flex-row items-center">
            <View className="mr-3 h-11 w-11 items-center justify-center rounded-2xl bg-white dark:bg-gray-900">
              <FontAwesome name="download" size={18} color="#059669" />
            </View>
            <View className="flex-1">
              <Text className="text-sm font-semibold text-gray-900 dark:text-white">Choose export format</Text>
              <Text className="mt-1 text-xs text-gray-600 dark:text-gray-300">
                CSV for spreadsheets, Excel for richer sharing, JSON for raw data.
              </Text>
            </View>
          </View>
        </View>

        <View className="mb-5 gap-3">
          {[
            { helper: 'Spreadsheet-friendly export', iconName: 'table' as const, key: 'csv', label: 'CSV' },
            {
              helper: 'Best for rich workbook sharing',
              iconName: 'file-excel-o' as const,
              key: 'xlsx',
              label: 'Excel (.xlsx)',
            },
            { helper: 'Structured raw data export', iconName: 'code' as const, key: 'json', label: 'JSON' },
          ].map(option => {
            const selected = format === option.key;
            return (
              <Pressable
                key={option.key}
                onPress={() => setFormat(option.key as ExportFormat)}
                className={`rounded-2xl border px-4 py-4 ${
                  selected
                    ? 'border-emerald-500 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950/30'
                    : 'border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900'
                }`}
              >
                <View className="flex-row items-center">
                  <View
                    className={`mr-3 h-10 w-10 items-center justify-center rounded-xl ${
                      selected ? 'bg-emerald-500' : 'bg-gray-100 dark:bg-gray-800'
                    }`}
                  >
                    <FontAwesome name={option.iconName} size={16} color={selected ? '#ffffff' : '#4B5563'} />
                  </View>
                  <View className="flex-1">
                    <Text
                      className={`text-sm font-semibold ${
                        selected ? 'text-emerald-700 dark:text-emerald-300' : 'text-gray-900 dark:text-white'
                      }`}
                    >
                      {option.label}
                    </Text>
                    <Text className="mt-1 text-xs text-gray-500 dark:text-gray-400">{option.helper}</Text>
                  </View>
                  <View
                    className={`h-5 w-5 rounded-full border-2 ${
                      selected ? 'border-emerald-500 bg-emerald-500' : 'border-gray-300 dark:border-gray-600'
                    }`}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>

        <View className="flex-row">
          <View className="mr-2 flex-1">
            <Button title="Cancel" variant="outline" size="small" onPress={() => setVisible(false)} />
          </View>
          <View className="flex-1">
            <Button
              title={exporting ? 'Exporting...' : 'Export'}
              variant="success"
              size="small"
              onPress={onExport}
              loading={exporting}
              disabled={exporting}
            />
          </View>
        </View>
      </FormModal>
    </>
  );
}
