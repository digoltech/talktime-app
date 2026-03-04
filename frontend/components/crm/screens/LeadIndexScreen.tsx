import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { Lead, LeadExportFilters } from '@/types/crm/lead.types';

import { useAuth } from '@/context/AuthContext';
import { FilterModal } from '@/components/common/FilterModal';
import { LeadCard } from '@/components/crm/LeadCard';
import { CrmEmptyState } from '@/components/crm/CrmEmptyState';
import { CrmIndexHeader } from '@/components/crm/CrmIndexHeader';
import { LeadExportModal } from '@/components/crm/LeadExportModal';
import { LeadImportModal } from '@/components/crm/LeadImportModal';
import { useCrmRouteBase } from '@/components/crm/screens/useCrmRouteBase';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { Button } from '@/components/ui/Button';
import { notifyError } from '@/lib/toast';
import leadsService from '@/services/crm/leads.service';

const filterConfig = [
  { key: 'pipelineStage', label: 'Pipeline Stage', type: 'select' as const, options: [
    { label: 'New Lead', value: 'NEW_LEAD' }, { label: 'Contacted', value: 'CONTACTED' }, { label: 'Interested', value: 'INTERESTED' },
    { label: 'Qualified', value: 'QUALIFIED' }, { label: 'Proposal Sent', value: 'PROPOSAL_SENT' }, { label: 'Won', value: 'WON' }, { label: 'Lost', value: 'LOST' },
  ]},
  { key: 'leadSource', label: 'Lead Source', type: 'select' as const, options: [
    { label: 'Website Form', value: 'WEBSITE_FORM' }, { label: 'WhatsApp Message', value: 'WHATSAPP_MESSAGE' }, { label: 'Instagram DM', value: 'INSTAGRAM_DM' },
    { label: 'Facebook Ad', value: 'FACEBOOK_AD' }, { label: 'Phone Call', value: 'PHONE_CALL' }, { label: 'Walk-in Entry', value: 'WALK_IN_ENTRY' }, { label: 'Referral', value: 'REFERRAL' },
  ]},
  { key: 'purchaseTimeline', label: 'Timeline', type: 'select' as const, options: [
    { label: 'Immediate', value: 'IMMEDIATE' }, { label: 'Within 7 Days', value: 'WITHIN_7_DAYS' }, { label: 'Within 30 Days', value: 'WITHIN_30_DAYS' },
    { label: 'Within 90 Days', value: 'WITHIN_90_DAYS' }, { label: 'Exploring', value: 'EXPLORING' }, { label: 'Unknown', value: 'UNKNOWN' },
  ]},
  { key: 'overdueOnly', label: 'Overdue', type: 'select' as const, options: [{ label: 'Overdue Only', value: 'true' }, { label: 'Not Overdue', value: 'false' }]},
  { key: 'isDecisionMaker', label: 'Decision Maker', type: 'select' as const, options: [{ label: 'Yes', value: 'true' }, { label: 'No', value: 'false' }]},
  { key: 'ownerId', label: 'Owner ID', type: 'text' as const },
];

export default function LeadIndexScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const { baseHref } = useCrmRouteBase();
  const isDark = colorScheme === 'dark';
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [search, setSearch] = useState('');
  const [scoreBand, setScoreBand] = useState<'ALL' | 'HIGH' | 'MEDIUM' | 'LOW'>('ALL');
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({ pipelineStage: '', leadSource: '', ownerId: '', overdueOnly: '', isDecisionMaker: '', purchaseTimeline: '' });

  const load = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const params: Record<string, unknown> = {
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(filters.pipelineStage ? { pipelineStage: filters.pipelineStage } : {}),
        ...(filters.leadSource ? { leadSource: filters.leadSource } : {}),
        ...(filters.ownerId ? { ownerId: Number(filters.ownerId) } : {}),
        ...(filters.overdueOnly ? { overdueOnly: filters.overdueOnly } : {}),
        ...(filters.isDecisionMaker ? { isDecisionMaker: filters.isDecisionMaker } : {}),
        ...(filters.purchaseTimeline ? { purchaseTimeline: filters.purchaseTimeline } : {}),
      };
      const res = await leadsService.list<any>(params, { accessToken });
      setLeads((res.data?.data?.leads || []) as Lead[]);
    } catch (error) {
      notifyError(error, { title: 'Failed to load leads' });
      setLeads([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [accessToken, search, filters]);

  const filteredLeads = useMemo(
    () => leads
      .filter(lead => {
        const score = lead.leadScore ?? 0;
        if (scoreBand === 'HIGH') return score >= 75;
        if (scoreBand === 'MEDIUM') return score >= 55 && score < 75;
        if (scoreBand === 'LOW') return score < 55;
        return true;
      })
      .sort((a, b) => (b.leadScore ?? 0) - (a.leadScore ?? 0)),
    [leads, scoreBand],
  );

  const activeFilterCount = Object.values(filters).filter(Boolean).length + (scoreBand !== 'ALL' ? 1 : 0);
  const exportFilters: LeadExportFilters = {
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(filters.pipelineStage ? { pipelineStage: filters.pipelineStage as any, status: filters.pipelineStage } : {}),
    ...(filters.leadSource ? { leadSource: filters.leadSource as any } : {}),
    ...(filters.ownerId ? { ownerId: Number(filters.ownerId) } : {}),
    ...(filters.overdueOnly === 'true' ? { overdueOnly: true } : {}),
    ...(filters.isDecisionMaker === 'true' ? { isDecisionMaker: true } : {}),
    ...(filters.isDecisionMaker === 'false' ? { isDecisionMaker: false } : {}),
    ...(filters.purchaseTimeline ? { purchaseTimeline: filters.purchaseTimeline as any } : {}),
  };

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CrmIndexHeader
        addAction={{ button: { title: 'Add', icon: 'plus', onPress: () => router.push(`${baseHref}/leads/AddLead` as any) } }}
        importAction={{ render: <LeadImportModal buttonLabel="Import" fullWidth onImported={load} /> }}
        exportAction={{ render: <LeadExportModal buttonLabel="Export" fullWidth defaultFilters={exportFilters} /> }}
        search={search}
        onSearchChange={setSearch}
        placeholder="Search by customer, phone, brand, source, or stage"
        isDark={isDark}
        filterSlot={
          <View className="mx-4 mb-4">
            <View className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-3">
              <View className="flex-row items-center justify-between">
                <Text className="text-sm font-semibold text-gray-900 dark:text-white">Filters {activeFilterCount ? `(${activeFilterCount})` : ''}</Text>
                <Button title="Open Filters" variant="outline" size="extra-small" onPress={() => setFilterModalVisible(true)} />
              </View>
              <View className="flex-row items-center mt-3">
                {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const).map(band => (
                  <Pressable
                    key={band}
                    onPress={() => setScoreBand(band)}
                    className={`mr-2 px-3 py-2 rounded-lg border ${scoreBand === band ? 'bg-violet-600 border-violet-600' : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700'}`}
                  >
                    <Text className={`text-xs font-semibold ${scoreBand === band ? 'text-white' : 'text-gray-700 dark:text-gray-200'}`}>{band}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        }
      />

      <FilterModal
        isDark={isDark}
        visible={filterModalVisible}
        clearFilters={() => {
          setFilters({ pipelineStage: '', leadSource: '', ownerId: '', overdueOnly: '', isDecisionMaker: '', purchaseTimeline: '' });
          setScoreBand('ALL');
        }}
        filterConfig={filterConfig}
        filters={filters}
        setFilterModalVisible={setFilterModalVisible}
        handleFilterChange={(key, value) => setFilters(prev => ({ ...prev, [key]: value }))}
      />

      {loading ? (
        <View className="px-4"><ListSkeleton rows={4} /></View>
      ) : (
        <ScrollView className="px-4">
          {filteredLeads.length === 0 ? (
            <CrmEmptyState
              icon="person-search"
              title="No Leads Found"
              description="Try a wider filter, or create a new lead to start your pipeline."
              actionLabel="Create Lead"
              onAction={() => router.push(`${baseHref}/leads/AddLead` as any)}
            />
          ) : (
            filteredLeads.map(item => (
              <LeadCard key={item.id} item={item} onPress={() => router.push(`${baseHref}/leads/LeadProfile?id=${item.id}` as any)} />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}
