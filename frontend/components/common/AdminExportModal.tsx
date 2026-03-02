import { useState } from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import * as Sharing from 'expo-sharing';
import { Picker } from '@react-native-picker/picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Modal, Pressable, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { notifyError, notifySuccess } from '@/lib/toast';
import { createCrudService } from '@/services/core/request';

type ExportFormat = 'csv' | 'xlsx' | 'json';

type AdminExportModalProps = {
  buttonLabel?: string;
  endpoint: string;
  filters?: Record<string, unknown>;
  fullWidth?: boolean;
  icon?: keyof typeof FontAwesome.glyphMap;
  title?: string;
};

const crud = createCrudService('Export failed');

export function AdminExportModal({
  buttonLabel = 'Export',
  endpoint,
  filters,
  fullWidth = false,
  icon = 'download',
  title = 'Export Data',
}: AdminExportModalProps) {
  const { accessToken } = useAuth();
  const [visible, setVisible] = useState(false);
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [exporting, setExporting] = useState(false);

  const onExport = async () => {
    if (!accessToken) return;
    setExporting(true);
    try {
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
      <Pressable
        className={`rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 dark:border-emerald-800 dark:bg-emerald-950/40 ${
          fullWidth ? 'w-full' : ''
        }`}
        onPress={() => setVisible(true)}
      >
        <View className="flex-row items-center justify-center">
          <FontAwesome name={icon} size={16} color="#047857" style={{ marginRight: 8 }} />
          <Text className="text-emerald-700 font-bold dark:text-emerald-300">{buttonLabel}</Text>
        </View>
      </Pressable>

      <Modal visible={visible} transparent animationType="slide" onRequestClose={() => setVisible(false)}>
        <View className="flex-1 justify-end bg-black/50">
          <View className="rounded-t-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <Text className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">{title}</Text>
            <Text className="mb-3 text-xs text-gray-500 dark:text-gray-400">
              Current screen filters will be applied.
            </Text>

            <View className="mb-4 rounded-lg border border-gray-300 bg-gray-50 dark:border-gray-700 dark:bg-gray-800">
              <Picker selectedValue={format} onValueChange={value => setFormat(value as ExportFormat)}>
                <Picker.Item label="CSV" value="csv" />
                <Picker.Item label="Excel (.xlsx)" value="xlsx" />
                <Picker.Item label="JSON" value="json" />
              </Picker>
            </View>

            <View className="flex-row">
              <Pressable
                className="mr-2 flex-1 rounded-lg border border-gray-300 px-4 py-3"
                onPress={() => setVisible(false)}
              >
                <Text className="text-center font-semibold text-gray-700">Cancel</Text>
              </Pressable>
              <Pressable
                className={`flex-1 rounded-lg px-4 py-3 ${exporting ? 'bg-gray-300' : 'bg-emerald-600'}`}
                disabled={exporting}
                onPress={onExport}
              >
                <Text className="text-center font-semibold text-white">{exporting ? 'Exporting...' : 'Export'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
