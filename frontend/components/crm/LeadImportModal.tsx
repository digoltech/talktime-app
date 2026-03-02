import { useState } from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import * as FileSystem from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import { Modal, Pressable, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import leadsService from '@/services/crm/leads.service';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';

type LeadImportModalProps = {
  buttonLabel?: string;
  fullWidth?: boolean;
  icon?: keyof typeof FontAwesome.glyphMap;
  onImported?: () => void;
};

type SelectedFile = {
  name: string;
  uri: string;
};

export function LeadImportModal({
  buttonLabel = 'Import',
  fullWidth = false,
  icon = 'upload',
  onImported,
}: LeadImportModalProps) {
  const { accessToken } = useAuth();
  const [visible, setVisible] = useState(false);
  const [importing, setImporting] = useState(false);
  const [selectedFile, setSelectedFile] = useState<SelectedFile | null>(null);

  const pickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
        type: [
          'text/csv',
          'application/json',
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ],
      });

      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri || !asset?.name) {
        notifyError('Invalid file selected', { title: 'Import failed' });
        return;
      }
      setSelectedFile({ name: asset.name, uri: asset.uri });
    } catch (error) {
      notifyError(error, { title: 'Failed to pick file' });
    }
  };

  const importFile = async () => {
    if (!accessToken || !selectedFile) return;
    setImporting(true);
    try {
      const contentBase64 = await FileSystem.readAsStringAsync(selectedFile.uri, {
        encoding: 'base64',
      });

      const response = await leadsService.importBulk<any>(
        {
          contentBase64,
          fileName: selectedFile.name,
        },
        { accessToken },
      );

      const data = response?.data?.data || {};
      notifySuccess(
        'Lead import completed',
        `Created: ${data.created || 0}, Failed: ${data.failed || 0}, Rows: ${data.totalRows || 0}`,
      );
      if (Array.isArray(data.errors) && data.errors.length > 0) {
        const first = data.errors[0];
        notifyInfo('Import warning', `Row ${first.index}: ${first.message}`);
      }
      setVisible(false);
      setSelectedFile(null);
      onImported?.();
    } catch (error) {
      notifyError(error, { title: 'Lead import failed' });
    } finally {
      setImporting(false);
    }
  };

  return (
    <>
      <Pressable
        className={`rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-4 dark:border-indigo-800 dark:bg-indigo-950/40 ${
          fullWidth ? 'w-full' : 'ml-2'
        }`}
        onPress={() => setVisible(true)}
      >
        <View className="flex-row items-center justify-center">
          <FontAwesome name={icon} size={16} color="#4338ca" style={{ marginRight: 8 }} />
          <Text className="font-bold text-indigo-700 dark:text-indigo-300">{buttonLabel}</Text>
        </View>
      </Pressable>

      <Modal visible={visible} transparent animationType="slide" onRequestClose={() => setVisible(false)}>
        <View className="flex-1 bg-black/40 justify-end">
          <View className="bg-white dark:bg-gray-900 rounded-t-3xl p-5 border border-gray-200 dark:border-gray-800">
            <Text className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Import Leads File</Text>
            <Text className="text-xs text-gray-500 dark:text-gray-400 mb-3">
              Supported: CSV, Excel (.xlsx/.xls), JSON
            </Text>
            <Text className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              Columns: customerId or customerPhone, customerName, brand, model, color, nextFollowUp,
              preferredPaymentMethod, preferredPaymentBank
            </Text>

            <Pressable
              onPress={pickFile}
              className="rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-4 py-3 mb-3"
            >
              <Text className="text-sm text-gray-700 dark:text-gray-200">
                {selectedFile ? selectedFile.name : 'Choose file'}
              </Text>
            </Pressable>

            <View className="flex-row">
              <Pressable
                onPress={() => {
                  setVisible(false);
                  setSelectedFile(null);
                }}
                className="flex-1 rounded-lg border border-gray-300 px-4 py-3 mr-2"
              >
                <Text className="text-center text-gray-700 font-semibold">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={importFile}
                disabled={!selectedFile || importing}
                className={`flex-1 rounded-lg px-4 py-3 ${!selectedFile || importing ? 'bg-gray-300' : 'bg-violet-600'}`}
              >
                <Text className="text-center text-white font-semibold">{importing ? 'Importing...' : 'Import'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
