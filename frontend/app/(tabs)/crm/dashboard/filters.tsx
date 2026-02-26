import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { CommonHeader } from '@/components/common/CommonHeader';
import { StoreSelector } from '@/components/common/StoreSelector';

type FilterParams = {
  brand?: string;
  dateFrom?: string;
  dateTo?: string;
  leadStatus?: string;
  search?: string;
  storeId?: string;
  templateStatus?: string;
};

const leadStatuses = ['', 'PENDING', 'INTERESTED', 'NEGOTIATION', 'WON', 'LOST'];
const templateStatuses = ['', 'DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED'];

export default function CRMDashboardFiltersPage() {
  const router = useRouter();
  const params = useLocalSearchParams<FilterParams>();
  const { role, storeId } = useAuth();

  const [storeFilter, setStoreFilter] = useState<string>(params.storeId || storeId || '');
  const [dateFrom, setDateFrom] = useState(params.dateFrom || '');
  const [dateTo, setDateTo] = useState(params.dateTo || '');
  const [brand, setBrand] = useState(params.brand || '');
  const [search, setSearch] = useState(params.search || '');
  const [leadStatus, setLeadStatus] = useState(params.leadStatus || '');
  const [templateStatus, setTemplateStatus] = useState(params.templateStatus || '');

  const apply = () => {
    const nextParams: Record<string, string> = {};
    const effectiveStore = role === 'STORE_MANAGER' ? '' : storeFilter;

    if (effectiveStore) nextParams.storeId = effectiveStore;
    if (dateFrom) nextParams.dateFrom = dateFrom;
    if (dateTo) nextParams.dateTo = dateTo;
    if (brand) nextParams.brand = brand;
    if (search) nextParams.search = search;
    if (leadStatus) nextParams.leadStatus = leadStatus;
    if (templateStatus) nextParams.templateStatus = templateStatus;

    router.replace({ params: nextParams, pathname: '/(tabs)/crm/dashboard' } as any);
  };

  const clear = () => {
    setDateFrom('');
    setDateTo('');
    setBrand('');
    setSearch('');
    setLeadStatus('');
    setTemplateStatus('');
    if (role !== 'STORE_MANAGER') setStoreFilter('');
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="CRM Filters" description="Store, date, brand and status filters" showBackButton />
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        {role === 'ADMIN' && (
          <View className="mb-4">
            <Text className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Store</Text>
            <StoreSelector selectedStoreId={storeFilter} onSelectStore={setStoreFilter} />
          </View>
        )}

        {role === 'STORE_MANAGER' && (
          <View className="mb-4 px-3 py-3 rounded-lg bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-800">
            <Text className="text-xs text-gray-500 dark:text-gray-400">Store scope</Text>
            <Text className="text-sm font-semibold text-gray-900 dark:text-white mt-1">
              Fixed to your store ({storeId || 'N/A'})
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
    </SafeAreaView>
  );
}
