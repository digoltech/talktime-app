import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';
import { StoreSelector } from '@/components/common/StoreSelector';

type FilterParams = {
  brand?: string;
  dateFrom?: string;
  dateTo?: string;
  employeeId?: string;
  leadStage?: string;
  leadStatus?: string;
  namespace?: string;
  paymentPref?: string;
  search?: string;
  source?: string;
  storeId?: string;
  target?: string;
  templateStatus?: string;
};

const leadStatuses = ['', 'PENDING', 'INTERESTED', 'NEGOTIATION', 'WON', 'LOST'];
const templateStatuses = ['', 'DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED'];
const leadSources = ['', 'WEBSITE_FORM', 'WHATSAPP_MESSAGE', 'INSTAGRAM_DM', 'FACEBOOK_AD', 'PHONE_CALL', 'WALK_IN_ENTRY', 'REFERRAL'];
const paymentPrefs = ['', 'CREDIT_CARD', 'DEBIT_CARD', 'UPI', 'CASH', 'NET_BANKING', 'EMI', 'OTHER'];

export default function CRMDashboardFiltersPage() {
  const router = useRouter();
  const params = useLocalSearchParams<FilterParams>();
  const { role, storeId } = useAuth();
  const isAdmin = role === 'ADMIN';
  const isManager = role === 'STORE_MANAGER';
  const isEmployee = role === 'EMPLOYEE';

  const [storeFilter, setStoreFilter] = useState<string>(params.storeId || storeId || '');
  const [dateFrom, setDateFrom] = useState(params.dateFrom || '');
  const [dateTo, setDateTo] = useState(params.dateTo || '');
  const [brand, setBrand] = useState(params.brand || '');
  const [search, setSearch] = useState(params.search || '');
  const [leadStatus, setLeadStatus] = useState(params.leadStage || params.leadStatus || '');
  const [templateStatus, setTemplateStatus] = useState(params.templateStatus || '');
  const [source, setSource] = useState(params.source || '');
  const [paymentPref, setPaymentPref] = useState(params.paymentPref || '');
  const [employeeId, setEmployeeId] = useState<string | undefined>(params.employeeId || undefined);

  const apply = () => {
    const nextParams: Record<string, string> = {};
    const effectiveStore = isAdmin ? storeFilter : '';
    const targetPath =
      params.target === 'analysis'
        ? params.namespace === 'sales'
          ? '/(tabs)/sales/analysis'
          : '/(tabs)/crm/dashboard/analysis'
        : '/(tabs)/crm/dashboard';

    if (effectiveStore) nextParams.storeId = effectiveStore;
    if (dateFrom) nextParams.dateFrom = dateFrom;
    if (dateTo) nextParams.dateTo = dateTo;
    if (brand) nextParams.brand = brand;
    if (search) nextParams.search = search;
    if (leadStatus) nextParams.leadStatus = leadStatus;
    if (templateStatus) nextParams.templateStatus = templateStatus;
    if (source) nextParams.source = source;
    if (paymentPref) nextParams.paymentPref = paymentPref;
    if (employeeId && isAdmin) nextParams.employeeId = employeeId;
    if (params.target === 'analysis' && params.namespace) nextParams.namespace = params.namespace;

    router.replace({ params: nextParams, pathname: targetPath } as any);
  };

  const clear = () => {
    setDateFrom('');
    setDateTo('');
    setBrand('');
    setSearch('');
    setLeadStatus('');
    setTemplateStatus('');
    setSource('');
    setPaymentPref('');
    if (isAdmin) setEmployeeId(undefined);
    if (isAdmin) setStoreFilter('');
  };

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        {isAdmin && (
          <View className="mb-4">
            <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Store</Text>
            <StoreSelector selectedStoreId={storeFilter} onSelectStore={setStoreFilter} />
          </View>
        )}

        {isManager && (
          <View className="mb-4 px-3 py-3 rounded-lg bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-800">
            <Text className="text-xs text-gray-500 dark:text-gray-400">Store scope</Text>
            <Text className="text-sm font-semibold text-gray-900 dark:text-white mt-1">
              Fixed to your store-wide CRM analytics ({storeId || 'N/A'})
            </Text>
          </View>
        )}

        <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Date From</Text>
        <TextInput
          value={dateFrom}
          onChangeText={setDateFrom}
          placeholder="YYYY-MM-DD"
          placeholderTextColor="#9CA3AF"
          className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-4 py-3 mb-3 text-gray-900 dark:text-white"
        />

        <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Date To</Text>
        <TextInput
          value={dateTo}
          onChangeText={setDateTo}
          placeholder="YYYY-MM-DD"
          placeholderTextColor="#9CA3AF"
          className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-4 py-3 mb-3 text-gray-900 dark:text-white"
        />

        <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Brand</Text>
        <TextInput
          value={brand}
          onChangeText={setBrand}
          placeholder="e.g. Apple"
          placeholderTextColor="#9CA3AF"
          className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-4 py-3 mb-3 text-gray-900 dark:text-white"
        />

        <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Search</Text>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="name / phone / model"
          placeholderTextColor="#9CA3AF"
          className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg px-4 py-3 mb-3 text-gray-900 dark:text-white"
        />

        <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Lead Source</Text>
        <View className="flex-row flex-wrap mb-3">
          {leadSources.map(s => (
            <Pressable
              key={s || 'ALL_SOURCE'}
              onPress={() => setSource(s)}
              className={`mr-2 mb-2 px-3 py-2 rounded-lg ${source === s ? 'bg-violet-600' : 'bg-gray-200 dark:bg-gray-800'}`}
            >
              <Text className={`${source === s ? 'text-white' : 'text-gray-800 dark:text-gray-200'} text-xs font-semibold`}>
                {s ? s.replaceAll('_', ' ') : 'ALL'}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Payment Preference</Text>
        <View className="flex-row flex-wrap mb-3">
          {paymentPrefs.map(s => (
            <Pressable
              key={s || 'ALL_PAYMENT'}
              onPress={() => setPaymentPref(s)}
              className={`mr-2 mb-2 px-3 py-2 rounded-lg ${paymentPref === s ? 'bg-violet-600' : 'bg-gray-200 dark:bg-gray-800'}`}
            >
              <Text
                className={`${paymentPref === s ? 'text-white' : 'text-gray-800 dark:text-gray-200'} text-xs font-semibold`}
              >
                {s ? s.replaceAll('_', ' ') : 'ALL'}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Lead Status</Text>
        <View className="flex-row flex-wrap mb-3">
          {leadStatuses.map(s => (
            <Pressable
              key={s || 'ALL'}
              onPress={() => setLeadStatus(s)}
              className={`mr-2 mb-2 px-3 py-2 rounded-lg ${leadStatus === s ? 'bg-violet-600' : 'bg-gray-200 dark:bg-gray-800'}`}
            >
              <Text
                className={`${leadStatus === s ? 'text-white' : 'text-gray-800 dark:text-gray-200'} text-xs font-semibold`}
              >
                {s || 'ALL'}
              </Text>
            </Pressable>
          ))}
        </View>

        {isAdmin && (
          <View className="mb-4">
            <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Employee</Text>
            <EmployeeSelector selectedEmployee={employeeId} onSelectEmployee={id => setEmployeeId(id)} />
          </View>
        )}

        {!isAdmin && (
          <View className="mb-4 px-3 py-3 rounded-lg bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-800">
            <Text className="text-xs text-gray-500 dark:text-gray-400">{isEmployee ? 'Employee scope' : 'Scope'}</Text>
            <Text className="text-sm font-semibold text-gray-900 dark:text-white mt-1">
              {isEmployee ? 'Fixed to your own CRM activity' : 'Employee drill-down is available only for admins'}
            </Text>
          </View>
        )}

        <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Template Status</Text>
        <View className="flex-row flex-wrap mb-4">
          {templateStatuses.map(s => (
            <Pressable
              key={s || 'ALL'}
              onPress={() => setTemplateStatus(s)}
              className={`mr-2 mb-2 px-3 py-2 rounded-lg ${templateStatus === s ? 'bg-violet-600' : 'bg-gray-200 dark:bg-gray-800'}`}
            >
              <Text
                className={`${templateStatus === s ? 'text-white' : 'text-gray-800 dark:text-gray-200'} text-xs font-semibold`}
              >
                {s || 'ALL'}
              </Text>
            </Pressable>
          ))}
        </View>

        <View className="flex-row">
          <Pressable onPress={clear} className="flex-1 bg-gray-300 dark:bg-gray-700 rounded-lg py-3 mr-2">
            <Text className="text-center text-gray-800 dark:text-gray-100 font-semibold">Clear</Text>
          </Pressable>
          <Pressable onPress={apply} className="flex-1 bg-violet-600 rounded-lg py-3">
            <Text className="text-center text-white font-semibold">Apply</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
