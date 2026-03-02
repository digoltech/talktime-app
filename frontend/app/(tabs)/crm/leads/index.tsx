import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { Lead } from '@/types/crm/lead.types';

import { notifyError } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import { LeadCard } from '@/components/crm/LeadCard';
import leadsService from '@/services/crm/leads.service';
import { CrmEmptyState } from '@/components/crm/CrmEmptyState';
import { CrmIndexHeader } from '@/components/crm/CrmIndexHeader';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { LeadExportModal } from '@/components/crm/LeadExportModal';
import { LeadImportModal } from '@/components/crm/LeadImportModal';

export default function LeadsScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [search, setSearch] = useState('');
  const [scoreBand, setScoreBand] = useState<'ALL' | 'HIGH' | 'MEDIUM' | 'LOW'>('ALL');

  const load = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await leadsService.list<any>({}, { accessToken });
      setLeads((res.data?.data?.leads || []) as Lead[]);
    } catch (error) {
      notifyError(error, { title: 'Failed to load leads' });
      setLeads([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [accessToken]);

  const normalizedSearch = search.trim().toLowerCase();

  const filteredLeads = leads
    .filter(lead => {
      const score = lead.leadScore ?? 0;
      if (scoreBand === 'HIGH') return score >= 75;
      if (scoreBand === 'MEDIUM') return score >= 55 && score < 75;
      if (scoreBand === 'LOW') return score < 55;
      return true;
    })
    .filter(lead => {
      if (!normalizedSearch) return true;
      const haystack = [
        lead.customer?.name,
        lead.customer?.phoneNumber,
        lead.customer?.city,
        lead.brand,
        lead.model,
        lead.color,
        lead.status,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(normalizedSearch);
    })
    .sort((a, b) => (b.leadScore ?? 0) - (a.leadScore ?? 0));

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CrmIndexHeader
        addAction={{
          button: {
            title: 'Add',
            icon: 'plus',
            onPress: () => router.push('/(tabs)/crm/leads/AddLead' as any),
          },
        }}
        importAction={{
          render: <LeadImportModal buttonLabel="Import" fullWidth onImported={load} />,
        }}
        exportAction={{
          render: <LeadExportModal buttonLabel="Export" fullWidth />,
        }}
        search={search}
        onSearchChange={setSearch}
        placeholder="Search by customer, phone, brand, or status"
        isDark={isDark}
        filterSlot={
          <View className="flex-row items-start justify-center bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-3 mx-4 mb-4">
            {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const).map(band => (
              <Pressable
                key={band}
                onPress={() => setScoreBand(band)}
                className={`mr-2 px-3 py-2 rounded-lg border ${scoreBand === band ? 'bg-violet-600 border-violet-600' : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700'}`}
              >
                <Text
                  className={`text-xs font-semibold ${scoreBand === band ? 'text-white' : 'text-gray-700 dark:text-gray-200'}`}
                >
                  {band}
                </Text>
              </Pressable>
            ))}
          </View>
        }
      />

      {loading ? (
        <View className="px-4">
          <ListSkeleton rows={4} />
        </View>
      ) : (
        <ScrollView className="px-4">
          {filteredLeads.length === 0 ? (
            <CrmEmptyState
              icon="person-search"
              title="No Leads Yet"
              description="Create your first lead to start tracking customer interest."
              actionLabel="Create Lead"
              onAction={() => router.push('/(tabs)/crm/leads/AddLead' as any)}
            />
          ) : (
            filteredLeads.map(item => (
              <LeadCard
                key={item.id}
                item={item}
                onPress={() => router.push(`/(tabs)/crm/leads/LeadProfile?id=${item.id}` as any)}
              />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}
