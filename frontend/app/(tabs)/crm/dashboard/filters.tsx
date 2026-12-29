import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import * as C from '@/components/crm/crmKit';
import { useAuth } from '@/context/AuthContext';
import { LEAD_SOURCE_VALUES } from '@/constants/crm/leadSources';
import { StoreSelector } from '@/components/common/StoreSelector';
import { EmployeeSelector } from '@/components/common/EmployeeSelector';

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

const leadStatuses = ['', 'NEW_LEAD', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'PROPOSAL_SENT', 'WON', 'LOST'];
const leadSources = ['', ...LEAD_SOURCE_VALUES];
const paymentPrefs = ['', 'CREDIT_CARD', 'DEBIT_CARD', 'UPI', 'CASH', 'NET_BANKING', 'EMI'];

export default function CRMDashboardFiltersPage() {
  const router = useRouter();
  const params = useLocalSearchParams<FilterParams>();
  const { role, storeId } = useAuth();
  const isAdmin = role === 'ADMIN';

  const [storeFilter, setStoreFilter] = useState<string>(params.storeId || storeId || '');
  const [dateFrom, setDateFrom] = useState(params.dateFrom || '');
  const [dateTo, setDateTo] = useState(params.dateTo || '');
  const [leadStatus, setLeadStatus] = useState(params.leadStage || params.leadStatus || '');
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
    if (dateFrom.trim()) nextParams.dateFrom = dateFrom.trim();
    if (dateTo.trim()) nextParams.dateTo = dateTo.trim();
    if (leadStatus) nextParams.leadStatus = leadStatus;
    if (source) nextParams.source = source;
    if (paymentPref) nextParams.paymentPref = paymentPref;
    if (employeeId && isAdmin) nextParams.employeeId = employeeId;
    if (params.target === 'analysis' && params.namespace) nextParams.namespace = params.namespace;

    router.replace({ params: nextParams, pathname: targetPath } as any);
  };

  const clear = () => {
    setDateFrom('');
    setDateTo('');
    setLeadStatus('');
    setSource('');
    setPaymentPref('');
    if (isAdmin) {
      setEmployeeId(undefined);
      setStoreFilter('');
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <View className="flex-row items-center justify-between px-5 py-3.5">
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text className="text-[16px] font-semibold text-[#5B4BFF]">Cancel</Text>
        </Pressable>
        <Text className={`text-[18px] font-extrabold ${C.ink}`}>Filter CRM</Text>
        <Pressable onPress={clear} hitSlop={10}>
          <Text className="text-[16px] font-semibold text-[#5B4BFF]">Reset</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 110, paddingTop: 6 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {isAdmin && (
          <View style={C.soft} className="mb-4 rounded-[22px] bg-white p-4 dark:bg-gray-900">
            <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Store</Text>
            <StoreSelector selectedStoreId={storeFilter} onSelectStore={setStoreFilter} />
          </View>
        )}

        <View className="mb-4 flex-row justify-between">
          <View className="w-[48.5%]">
            <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>From date</Text>
            <View style={C.soft} className="h-13 justify-center rounded-[18px] bg-white px-4 py-3 dark:bg-gray-900">
              <TextInput
                value={dateFrom}
                onChangeText={setDateFrom}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#9A96AE"
                style={{ minWidth: 0 }}
                className={`text-[14px] font-semibold ${C.ink}`}
              />
            </View>
          </View>
          <View className="w-[48.5%]">
            <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>To date</Text>
            <View style={C.soft} className="h-13 justify-center rounded-[18px] bg-white px-4 py-3 dark:bg-gray-900">
              <TextInput
                value={dateTo}
                onChangeText={setDateTo}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#9A96AE"
                style={{ minWidth: 0 }}
                className={`text-[14px] font-semibold ${C.ink}`}
              />
            </View>
          </View>
        </View>

        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Lead stage</Text>
        <View className="mb-4 flex-row flex-wrap">
          {leadStatuses.map(s => {
            const active = leadStatus === s;
            return (
              <Pressable
                key={s || 'ALL'}
                onPress={() => setLeadStatus(s)}
                style={active ? undefined : C.soft}
                className={`mb-2 mr-2 h-10 items-center justify-center rounded-full px-4 ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                }`}
              >
                <Text className={`text-[13px] font-bold ${active ? 'text-white' : C.ink}`}>
                  {s ? C.stageShortLabel(s) : 'All'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Lead source</Text>
        <View className="mb-4 flex-row flex-wrap">
          {leadSources.map(s => {
            const active = source === s;
            return (
              <Pressable
                key={s || 'ALL_SRC'}
                onPress={() => setSource(s)}
                style={active ? undefined : C.soft}
                className={`mb-2 mr-2 h-10 items-center justify-center rounded-full px-4 ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                }`}
              >
                <Text className={`text-[13px] font-bold ${active ? 'text-white' : C.ink}`}>
                  {s ? C.sourceShortLabel(s) : 'All'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Payment preference</Text>
        <View className="mb-4 flex-row flex-wrap">
          {paymentPrefs.map(s => {
            const active = paymentPref === s;
            return (
              <Pressable
                key={s || 'ALL_PAY'}
                onPress={() => setPaymentPref(s)}
                style={active ? undefined : C.soft}
                className={`mb-2 mr-2 h-10 items-center justify-center rounded-full px-4 ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                }`}
              >
                <Text className={`text-[13px] font-bold ${active ? 'text-white' : C.ink}`}>
                  {s ? s.replaceAll('_', ' ') : 'All'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {isAdmin && (
          <View style={C.soft} className="mb-4 rounded-[22px] bg-white p-4 dark:bg-gray-900">
            <Text className={`mb-2 text-[13px] font-bold ${C.muted}`}>Staff owner</Text>
            <EmployeeSelector selectedEmployee={employeeId} onSelectEmployee={id => setEmployeeId(id)} />
          </View>
        )}
      </ScrollView>

      <View className="absolute bottom-0 left-0 right-0 bg-[#F3F2F8] px-5 pb-5 pt-3 dark:bg-gray-950">
        <Pressable onPress={apply} className="h-14 items-center justify-center rounded-full bg-[#5B4BFF]">
          <Text className="text-[16px] font-extrabold text-white">Apply filters</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
