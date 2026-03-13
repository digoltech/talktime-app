import { useState } from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import * as FileSystem from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import { Pressable, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import leadsService from '@/services/crm/leads.service';
import { LEAD_IMPORT_PROVIDER_OPTIONS, type LeadImportProvider } from '@/constants/crm/leadSources';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';
import { Button } from '@/components/ui/Button';
import { FormModal } from '@/components/common/FormModal';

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
  const [importProvider, setImportProvider] = useState<LeadImportProvider>('GENERIC');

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
          importProvider,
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
      <Button
        title={buttonLabel}
        icon={icon as keyof typeof FontAwesome.glyphMap}
        variant="secondary"
        size="small"
        onPress={() => setVisible(true)}
        style={fullWidth ? { width: '100%' } : { marginLeft: 8 }}
      />

      <FormModal
        visible={visible}
        title="Import Leads File"
        description="Supported: CSV, Excel (.xlsx/.xls), JSON"
        onClose={() => {
          setVisible(false);
          setSelectedFile(null);
          setImportProvider('GENERIC');
        }}
      >
        <Text className="text-xs text-gray-500 dark:text-gray-400 mb-3">
          Pick the file type first. Google and Meta imports map their common export columns
          automatically. Generic import still supports your existing columns.
        </Text>

        <View className="mb-4">
          {LEAD_IMPORT_PROVIDER_OPTIONS.map(option => {
            const selected = importProvider === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => setImportProvider(option.value)}
                className={`rounded-lg border px-3 py-3 mb-2 ${selected ? 'border-violet-600 bg-violet-50 dark:bg-violet-950/40' : 'border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800'}`}
              >
                <Text className={`text-sm font-semibold ${selected ? 'text-violet-700 dark:text-violet-300' : 'text-gray-800 dark:text-gray-100'}`}>
                  {option.label}
                </Text>
                <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {option.description}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text className="text-xs text-gray-500 dark:text-gray-400 mb-4">
          Generic columns: customerId or customerPhone, customerName, brand, model, color,
          nextFollowUp, preferredPaymentMethod, preferredPaymentBank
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
          <View className="flex-1 mr-2">
            <Button
              title="Cancel"
              variant="outline"
              size="small"
              onPress={() => {
                setVisible(false);
                setSelectedFile(null);
                setImportProvider('GENERIC');
              }}
            />
          </View>
          <View className="flex-1">
            <Button
              title={importing ? 'Importing...' : 'Import'}
              variant="secondary"
              size="small"
              onPress={importFile}
              loading={importing}
              disabled={!selectedFile || importing}
            />
          </View>
        </View>
      </FormModal>
    </>
  );
}
