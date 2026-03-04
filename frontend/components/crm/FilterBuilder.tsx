import { Picker } from '@react-native-picker/picker';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import type { CampaignFilter } from '@/types/crm/campaign.types';

import { useAuth } from '@/context/AuthContext';
import { request } from '@/services/core/request';
import campaignsService from '@/services/crm/campaigns.service';
import { BrandSelector } from '@/components/common/BrandSelector';
import { StoreSelector } from '@/components/common/StoreSelector';
import { FormModal } from '@/components/common/FormModal';
import { Button } from '@/components/ui/Button';

type Props = {
  onApply: (filter: CampaignFilter) => void;
  loading?: boolean;
  selectedPreset?: CampaignFilter | null;
  submitLabel?: string;
};

const paymentMethodItems = ['CREDIT_CARD', 'DEBIT_CARD', 'UPI', 'CASH', 'NET_BANKING', 'EMI', 'OTHER'] as const;
const leadStageItems = ['NEW_LEAD', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'PROPOSAL_SENT', 'WON', 'LOST'] as const;
const audienceTypes = ['ALL', 'EXISTING_CUSTOMERS', 'NEW_LEADS'] as const;
const bankItems = [
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Bank of Baroda',
  'Punjab National Bank',
  'Canara Bank',
  'IDFC First Bank',
  'IndusInd Bank',
  'Union Bank of India',
  'Bank of India',
] as const;

const formatLabel = (value: string) => value.replaceAll('_', ' ');
const formatAudienceLabel = (value: string) => {
  switch (value) {
    case 'ALL':
      return 'All Customers';
    case 'EXISTING_CUSTOMERS':
      return 'Existing Customers';
    case 'NEW_LEADS':
      return 'New Leads';
    default:
      return formatLabel(value);
  }
};

type NewPhoneListResponse = {
  newPhones?: { model?: string | null }[];
};

type PreviewCustomer = {
  id: number;
  name: string;
  city?: string | null;
  phoneNumber?: string;
};

const PickerField = ({
  label,
  selectedValue,
  onValueChange,
  options,
  placeholder,
  enabled = true,
  formatOptionLabel = formatLabel,
}: {
  label: string;
  selectedValue: string;
  onValueChange: (value: string) => void;
  options: readonly string[];
  placeholder: string;
  enabled?: boolean;
  formatOptionLabel?: (value: string) => string;
}) => (
  <View className="mb-4">
    <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
      {label}
    </Text>
    <View
      className={`overflow-hidden rounded-xl border border-gray-200 bg-gray-100 dark:border-gray-700 dark:bg-gray-800 ${
        enabled ? '' : 'opacity-60'
      }`}
    >
      <Picker enabled={enabled} selectedValue={selectedValue} onValueChange={value => onValueChange(String(value))}>
        <Picker.Item label={placeholder} value="" />
        {options.map(option => (
          <Picker.Item key={option} label={formatOptionLabel(option)} value={option} />
        ))}
      </Picker>
    </View>
  </View>
);

export function FilterBuilder({
  loading,
  onApply,
  selectedPreset,
  submitLabel = 'Preview Recipients',
}: Props) {
  const { accessToken } = useAuth();
  const [modalVisible, setModalVisible] = useState(false);
  const [audienceType, setAudienceType] = useState<(typeof audienceTypes)[number]>('ALL');
  const [preferredPaymentMethod, setPreferredPaymentMethod] = useState('');
  const [leadStage, setLeadStage] = useState('');
  const [preferredPaymentBank, setPreferredPaymentBank] = useState('');
  const [leadBrand, setLeadBrand] = useState('');
  const [leadModel, setLeadModel] = useState('');
  const [leadModels, setLeadModels] = useState<string[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [minLeadBudget, setMinLeadBudget] = useState('');
  const [maxLeadBudget, setMaxLeadBudget] = useState('');
  const [estimatedReach, setEstimatedReach] = useState<number | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewCustomers, setPreviewCustomers] = useState<PreviewCustomer[]>([]);

  const filter = useMemo<CampaignFilter>(
    () => ({
      audienceType,
      preferredPaymentMethods: preferredPaymentMethod
        ? ([preferredPaymentMethod] as CampaignFilter['preferredPaymentMethods'])
        : undefined,
      preferredPaymentBanks: preferredPaymentBank ? [preferredPaymentBank] : undefined,
      leadStatuses: leadStage ? [leadStage] : undefined,
      leadBrands: leadBrand ? [leadBrand] : undefined,
      leadModels: leadModel ? [leadModel] : undefined,
      minLeadBudget: minLeadBudget ? Number(minLeadBudget) : undefined,
      maxLeadBudget: maxLeadBudget ? Number(maxLeadBudget) : undefined,
      storeIds: selectedStoreId ? [Number(selectedStoreId)] : undefined,
    }),
    [
      audienceType,
      leadBrand,
      leadModel,
      leadStage,
      maxLeadBudget,
      minLeadBudget,
      preferredPaymentBank,
      preferredPaymentMethod,
      selectedStoreId,
    ],
  );

  useEffect(() => {
    if (!selectedPreset) return;
    setAudienceType(selectedPreset.audienceType || 'ALL');
    setPreferredPaymentMethod(selectedPreset.preferredPaymentMethods?.[0] || '');
    setLeadStage(selectedPreset.leadStatuses?.[0] || '');
    setPreferredPaymentBank(selectedPreset.preferredPaymentBanks?.[0] || '');
    setLeadBrand(selectedPreset.leadBrands?.[0] || '');
    setLeadModel(selectedPreset.leadModels?.[0] || '');
    setSelectedStoreId(selectedPreset.storeIds?.[0] ? String(selectedPreset.storeIds[0]) : '');
    setMinLeadBudget(
      selectedPreset.minLeadBudget !== undefined && selectedPreset.minLeadBudget !== null
        ? String(selectedPreset.minLeadBudget)
        : '',
    );
    setMaxLeadBudget(
      selectedPreset.maxLeadBudget !== undefined && selectedPreset.maxLeadBudget !== null
        ? String(selectedPreset.maxLeadBudget)
        : '',
    );
  }, [selectedPreset]);

  useEffect(() => {
    let cancelled = false;

    const loadModels = async () => {
      setLeadModels([]);
      if (!leadBrand || !accessToken) return;

      setLoadingModels(true);
      try {
        const res = await request<NewPhoneListResponse>(
          {
            method: 'get',
            params: { brand: leadBrand, limit: 200 },
            url: '/newPhones',
          },
          {
            accessToken,
            context: { action: 'Load models failed', endpoint: '/newPhones' },
          },
        );

        const models = Array.from(
          new Set(
            (res.data?.newPhones || [])
              .map(phone => phone.model?.trim())
              .filter((value): value is string => Boolean(value)),
          ),
        ).sort((a, b) => a.localeCompare(b));

        if (!cancelled) {
          setLeadModels(models);
          setLeadModel(current => (current && models.includes(current) ? current : ''));
        }
      } catch {
        if (!cancelled) {
          setLeadModels([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingModels(false);
        }
      }
    };

    void loadModels();

    return () => {
      cancelled = true;
    };
  }, [accessToken, leadBrand]);

  useEffect(() => {
    if (!modalVisible || !accessToken) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const res = await campaignsService.previewFilter<any>(filter, 1, 1, { accessToken });
        const total = res.data?.pagination?.total;
        const customers = (res.data?.data || []) as PreviewCustomer[];
        if (!cancelled) {
          setEstimatedReach(typeof total === 'number' ? total : 0);
          setPreviewCustomers(customers.slice(0, 2));
        }
      } catch {
        if (!cancelled) {
          setEstimatedReach(null);
          setPreviewCustomers([]);
        }
      } finally {
        if (!cancelled) {
          setPreviewLoading(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [accessToken, filter, modalVisible]);

  const activeCount = [
    audienceType !== 'ALL' ? audienceType : '',
    preferredPaymentMethod,
    leadStage,
    preferredPaymentBank,
    leadBrand,
    leadModel,
    selectedStoreId,
    minLeadBudget,
    maxLeadBudget,
  ].filter(Boolean).length;

  const applyFilter = () => {
    onApply(filter);
    setModalVisible(false);
  };

  return (
    <View>
      <Pressable
        onPress={() => setModalVisible(true)}
        className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-800"
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-sm font-semibold text-gray-900 dark:text-white">Audience Filters</Text>
            <Text className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {activeCount > 0
                ? `${activeCount} audience filters selected`
                : 'Target by lead, payment, store, and budget details'}
            </Text>
          </View>
          <Text className="text-xs font-semibold text-violet-600 dark:text-violet-400">Configure</Text>
        </View>
      </Pressable>

      <FormModal
        visible={modalVisible}
        title="Select Campaign Audience"
        description="Target customers and leads using payment preference, lead stage, product interest, store, and budget."
        onClose={() => setModalVisible(false)}
      >
        <PickerField
          label="Audience Type"
          selectedValue={audienceType}
          onValueChange={value => setAudienceType((value || 'ALL') as (typeof audienceTypes)[number])}
          options={audienceTypes}
          placeholder="All customers"
          formatOptionLabel={formatAudienceLabel}
        />

        <PickerField
          label="Preferred Payment Method"
          selectedValue={preferredPaymentMethod}
          onValueChange={setPreferredPaymentMethod}
          options={paymentMethodItems}
          placeholder="All payment methods"
        />

        <PickerField
          label="Lead Stage"
          selectedValue={leadStage}
          onValueChange={setLeadStage}
          options={leadStageItems}
          placeholder="All lead stages"
        />

        <View className="mb-4">
          <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            Lead Brand
          </Text>
          <BrandSelector
            selectedBrand={leadBrand || undefined}
            onSelectBrand={brand => {
              if (brand !== leadBrand) {
                setLeadModel('');
                setLeadModels([]);
              }
              setLeadBrand(brand);
            }}
          />
          {!!leadBrand && (
            <View className="mt-2 flex-row">
              <Button
                title="Clear Brand"
                variant="outline"
                size="small"
                onPress={() => {
                  setLeadBrand('');
                  setLeadModel('');
                  setLeadModels([]);
                }}
              />
            </View>
          )}
        </View>

        <PickerField
          label="Lead Model"
          selectedValue={leadModel}
          onValueChange={setLeadModel}
          options={leadModels}
          placeholder={loadingModels ? 'Loading models...' : leadBrand ? 'All models' : 'Select brand first'}
          enabled={Boolean(leadBrand) && !loadingModels}
        />

        <PickerField
          label="Preferred Bank"
          selectedValue={preferredPaymentBank}
          onValueChange={setPreferredPaymentBank}
          options={bankItems}
          placeholder="All banks"
        />

        <View className="mb-4">
          <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            Store
          </Text>
          <StoreSelector selectedStoreId={selectedStoreId || undefined} onSelectStore={setSelectedStoreId} />
          {!!selectedStoreId && (
            <View className="mt-2 flex-row">
              <Button title="Clear Store" variant="outline" size="small" onPress={() => setSelectedStoreId('')} />
            </View>
          )}
        </View>

        <View className="mb-4 flex-row">
          <TextInput
            value={minLeadBudget}
            onChangeText={setMinLeadBudget}
            placeholder="Min Budget"
            keyboardType="numeric"
            placeholderTextColor="#9CA3AF"
            className="mr-2 flex-1 rounded-lg bg-gray-100 px-3 py-2 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
          <TextInput
            value={maxLeadBudget}
            onChangeText={setMaxLeadBudget}
            placeholder="Max Budget"
            keyboardType="numeric"
            placeholderTextColor="#9CA3AF"
            className="flex-1 rounded-lg bg-gray-100 px-3 py-2 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
        </View>

        <View className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-3 py-3 dark:border-blue-900/50 dark:bg-blue-950/30">
          <Text className="text-xs leading-5 text-blue-800 dark:text-blue-200">
            {audienceType === 'ALL'
              ? 'All selects all customers in the database, then applies the filters above.'
              : audienceType === 'NEW_LEADS'
              ? 'New Leads targets contacts with active leads and no completed sales, then applies the filters above.'
              : 'Existing Customers targets customers with completed sales, then applies the filters above.'}
          </Text>
        </View>

        <View className="mb-4 rounded-xl border border-violet-200 bg-violet-50 px-3 py-3 dark:border-violet-900/50 dark:bg-violet-950/30">
          <Text className="text-xs font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">
            Estimated Reach
          </Text>
          <Text className="mt-1 text-lg font-bold text-violet-900 dark:text-violet-100">
            {previewLoading ? 'Checking...' : estimatedReach === null ? 'Unavailable' : `${estimatedReach} recipients`}
          </Text>
          <Text className="mt-1 text-xs text-violet-800 dark:text-violet-200">
            This live preview updates as you change the audience filters.
          </Text>
          {!previewLoading && previewCustomers.length > 0 && (
            <View className="mt-2">
              <Text className="text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                Preview Recipients
              </Text>
              {previewCustomers.map(customer => (
                <Text key={customer.id} className="mt-1 text-xs text-violet-900 dark:text-violet-100">
                  {[customer.name, customer.city, customer.phoneNumber].filter(Boolean).join(' • ')}
                </Text>
              ))}
            </View>
          )}
        </View>

        <View className="flex-row">
          <View className="mr-2 flex-1">
            <Button title="Cancel" variant="outline" size="small" onPress={() => setModalVisible(false)} />
          </View>
          <View className="flex-1">
            <Button
              title={loading ? 'Previewing...' : submitLabel}
              variant="primary"
              size="small"
              onPress={applyFilter}
              disabled={loading}
            />
          </View>
        </View>
      </FormModal>
    </View>
  );
}
