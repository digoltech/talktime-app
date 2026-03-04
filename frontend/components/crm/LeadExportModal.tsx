import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Picker } from '@react-native-picker/picker';
import * as FileSystem from 'expo-file-system/legacy';
import { ScrollView, Text, TextInput, View } from 'react-native';

import type { LeadExportFilters, LeadExportFormat } from '@/types/crm/lead.types';

import { useAuth } from '@/context/AuthContext';
import storesService from '@/services/stores.service';
import leadsService from '@/services/crm/leads.service';
import { notifyError, notifySuccess } from '@/lib/toast';
import { Button } from '@/components/ui/Button';
import { FormModal } from '@/components/common/FormModal';

type LeadExportModalProps = {
  buttonLabel?: string;
  defaultFilters?: LeadExportFilters;
  fullWidth?: boolean;
  icon?: keyof typeof FontAwesome.glyphMap;
};

type StoreOption = {
  id: number;
  name: string;
};

const LEAD_STATUS_OPTIONS = ['NEW_LEAD', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'PROPOSAL_SENT', 'WON', 'LOST'];
const LEAD_SOURCE_OPTIONS = [
  'WEBSITE_FORM',
  'WHATSAPP_MESSAGE',
  'INSTAGRAM_DM',
  'FACEBOOK_AD',
  'PHONE_CALL',
  'WALK_IN_ENTRY',
  'REFERRAL',
];
const TIMELINE_OPTIONS = ['IMMEDIATE', 'WITHIN_7_DAYS', 'WITHIN_30_DAYS', 'WITHIN_90_DAYS', 'EXPLORING', 'UNKNOWN'];

const INVENTORY_TYPE_OPTIONS = ['NEW_PHONE', 'OLD_PHONE', 'OTHER_INVENTORY'];
const PREFERRED_PAYMENT_OPTIONS = ['CREDIT_CARD', 'DEBIT_CARD', 'UPI', 'CASH', 'NET_BANKING', 'EMI', 'OTHER'];

export function LeadExportModal({
  buttonLabel = 'Export',
  defaultFilters,
  fullWidth = false,
  icon = 'download',
}: LeadExportModalProps) {
  const { accessToken } = useAuth();
  const [visible, setVisible] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [stores, setStores] = useState<StoreOption[]>([]);
  const [format, setFormat] = useState<LeadExportFormat>('csv');
  const [status, setStatus] = useState(defaultFilters?.pipelineStage || defaultFilters?.status || '');
  const [leadSource, setLeadSource] = useState(defaultFilters?.leadSource || '');
  const [ownerId, setOwnerId] = useState(defaultFilters?.ownerId ? String(defaultFilters.ownerId) : '');
  const [inventoryType, setInventoryType] = useState(defaultFilters?.inventoryType || '');
  const [storeId, setStoreId] = useState(defaultFilters?.storeId ? String(defaultFilters.storeId) : '');
  const [preferredPaymentMethod, setPreferredPaymentMethod] = useState(defaultFilters?.preferredPaymentMethod || '');
  const [followUpDue, setFollowUpDue] = useState(
    defaultFilters?.overdueOnly ? 'true' : defaultFilters?.followUpDue === false ? 'false' : '',
  );
  const [isDecisionMaker, setIsDecisionMaker] = useState(
    defaultFilters?.isDecisionMaker === true ? 'true' : defaultFilters?.isDecisionMaker === false ? 'false' : '',
  );
  const [purchaseTimeline, setPurchaseTimeline] = useState(defaultFilters?.purchaseTimeline || '');
  const [budgetQualified, setBudgetQualified] = useState(
    defaultFilters?.budgetQualified === true ? 'true' : defaultFilters?.budgetQualified === false ? 'false' : '',
  );
  const [search, setSearch] = useState(defaultFilters?.search || '');

  useEffect(() => {
    const loadStores = async () => {
      if (!accessToken || !visible) return;
      try {
        const response = await storesService.list<any>({ limit: 200, page: 1 }, { accessToken });
        const rawStores = response?.data?.data?.stores || response?.data?.stores || response?.data?.data || [];
        if (Array.isArray(rawStores)) {
          setStores(
            rawStores
              .filter(item => item?.id && item?.name)
              .map(item => ({ id: Number(item.id), name: String(item.name) })),
          );
        }
      } catch {
        setStores([]);
      }
    };

    loadStores();
  }, [accessToken, visible]);

  const exportLeads = async () => {
    if (!accessToken) return;
    setExporting(true);
    try {
      const payload: { format: LeadExportFormat } & LeadExportFilters = {
        format,
        ...(status ? { status, pipelineStage: status } : {}),
        ...(leadSource ? { leadSource: leadSource as LeadExportFilters['leadSource'] } : {}),
        ...(ownerId ? { ownerId: Number(ownerId) } : {}),
        ...(inventoryType ? { inventoryType: inventoryType as LeadExportFilters['inventoryType'] } : {}),
        ...(storeId ? { storeId: Number(storeId) } : {}),
        ...(preferredPaymentMethod
          ? {
              preferredPaymentMethod: preferredPaymentMethod as LeadExportFilters['preferredPaymentMethod'],
            }
          : {}),
        ...(followUpDue === 'true' ? { followUpDue: true } : {}),
        ...(followUpDue === 'false' ? { followUpDue: false } : {}),
        ...(followUpDue === 'true' ? { overdueOnly: true } : {}),
        ...(isDecisionMaker === 'true' ? { isDecisionMaker: true } : {}),
        ...(isDecisionMaker === 'false' ? { isDecisionMaker: false } : {}),
        ...(purchaseTimeline ? { purchaseTimeline: purchaseTimeline as LeadExportFilters['purchaseTimeline'] } : {}),
        ...(budgetQualified === 'true' ? { budgetQualified: true } : {}),
        ...(budgetQualified === 'false' ? { budgetQualified: false } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      };

      const response = await leadsService.exportBulk<any>(payload, { accessToken });
      const data = response?.data?.data;

      if (!data?.fileName || !data?.contentBase64) {
        throw new Error('Invalid export response');
      }

      const filePath = `${FileSystem.cacheDirectory}${data.fileName}`;
      await FileSystem.writeAsStringAsync(filePath, data.contentBase64, { encoding: 'base64' });

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(filePath, {
          dialogTitle: 'Export Leads',
          mimeType: data.mimeType || undefined,
        });
      }

      notifySuccess('Leads exported', `Rows exported: ${data.totalRows || 0}`);
      setVisible(false);
    } catch (error) {
      notifyError(error, { title: 'Lead export failed' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <Button
        title={buttonLabel}
        icon={icon as keyof typeof FontAwesome.glyphMap}
        variant="success"
        size="small"
        onPress={() => setVisible(true)}
        style={fullWidth ? { width: '100%' } : { marginLeft: 8 }}
      />

      <FormModal
        visible={visible}
        title="Export Leads"
        onClose={() => setVisible(false)}
      >
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-2">Format</Text>
          <View className="rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 mb-3">
            <Picker selectedValue={format} onValueChange={v => setFormat(v as LeadExportFormat)}>
              <Picker.Item label="CSV" value="csv" />
              <Picker.Item label="Excel (.xlsx)" value="xlsx" />
              <Picker.Item label="JSON" value="json" />
            </Picker>
          </View>

          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-2">Pipeline Stage</Text>
          <View className="rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 mb-3">
            <Picker selectedValue={status} onValueChange={setStatus}>
              <Picker.Item label="All stages" value="" />
              {LEAD_STATUS_OPTIONS.map(option => (
                <Picker.Item key={option} label={option.replaceAll('_', ' ')} value={option} />
              ))}
            </Picker>
          </View>

          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-2">Lead Source</Text>
          <View className="rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 mb-3">
            <Picker selectedValue={leadSource} onValueChange={setLeadSource}>
              <Picker.Item label="All sources" value="" />
              {LEAD_SOURCE_OPTIONS.map(option => (
                <Picker.Item key={option} label={option.replaceAll('_', ' ')} value={option} />
              ))}
            </Picker>
          </View>

          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-2">Owner ID</Text>
          <TextInput
            className="rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-3 py-3 text-gray-900 dark:text-white mb-3"
            placeholder="Owner user id"
            placeholderTextColor="#9CA3AF"
            keyboardType="numeric"
            value={ownerId}
            onChangeText={setOwnerId}
          />

          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-2">Lead Type</Text>
          <View className="rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 mb-3">
            <Picker selectedValue={inventoryType} onValueChange={setInventoryType}>
              <Picker.Item label="All types" value="" />
              {INVENTORY_TYPE_OPTIONS.map(option => (
                <Picker.Item key={option} label={option.replaceAll('_', ' ')} value={option} />
              ))}
            </Picker>
          </View>

          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-2">Store</Text>
          <View className="rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 mb-3">
            <Picker selectedValue={storeId} onValueChange={setStoreId}>
              <Picker.Item label="All stores" value="" />
              {stores.map(store => (
                <Picker.Item key={store.id} label={store.name} value={String(store.id)} />
              ))}
            </Picker>
          </View>

          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-2">Preferred Payment</Text>
          <View className="rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 mb-3">
            <Picker selectedValue={preferredPaymentMethod} onValueChange={setPreferredPaymentMethod}>
              <Picker.Item label="All payment methods" value="" />
              {PREFERRED_PAYMENT_OPTIONS.map(option => (
                <Picker.Item key={option} label={option.replaceAll('_', ' ')} value={option} />
              ))}
            </Picker>
          </View>

          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-2">Follow Up Due</Text>
          <View className="rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 mb-3">
            <Picker selectedValue={followUpDue} onValueChange={setFollowUpDue}>
              <Picker.Item label="All" value="" />
              <Picker.Item label="Overdue only" value="true" />
              <Picker.Item label="No follow-up filter" value="false" />
            </Picker>
          </View>

          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-2">Decision Maker</Text>
          <View className="rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 mb-3">
            <Picker selectedValue={isDecisionMaker} onValueChange={setIsDecisionMaker}>
              <Picker.Item label="All" value="" />
              <Picker.Item label="Yes" value="true" />
              <Picker.Item label="No" value="false" />
            </Picker>
          </View>

          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-2">Purchase Timeline</Text>
          <View className="rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 mb-3">
            <Picker selectedValue={purchaseTimeline} onValueChange={setPurchaseTimeline}>
              <Picker.Item label="All timelines" value="" />
              {TIMELINE_OPTIONS.map(option => (
                <Picker.Item key={option} label={option.replaceAll('_', ' ')} value={option} />
              ))}
            </Picker>
          </View>

          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-2">Budget Qualified</Text>
          <View className="rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 mb-3">
            <Picker selectedValue={budgetQualified} onValueChange={setBudgetQualified}>
              <Picker.Item label="All" value="" />
              <Picker.Item label="Yes" value="true" />
              <Picker.Item label="No" value="false" />
            </Picker>
          </View>

          <Text className="text-xs text-gray-500 dark:text-gray-400 mb-2">Search</Text>
          <TextInput
            className="rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-3 py-3 text-gray-900 dark:text-white mb-4"
            placeholder="Customer, phone, brand, model"
            placeholderTextColor="#9CA3AF"
            value={search}
            onChangeText={setSearch}
          />
        </ScrollView>

        <View className="flex-row">
          <View className="flex-1 mr-2">
            <Button title="Cancel" variant="outline" size="small" onPress={() => setVisible(false)} />
          </View>
          <View className="flex-1">
            <Button
              title={exporting ? 'Exporting...' : 'Export'}
              variant="success"
              size="small"
              onPress={exportLeads}
              loading={exporting}
              disabled={exporting}
            />
          </View>
        </View>
      </FormModal>
    </>
  );
}
