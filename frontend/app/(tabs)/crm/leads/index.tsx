import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { Lead } from '@/types/crm/lead.types';

import { notifyError } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import { LeadCard } from '@/components/crm/LeadCard';
import leadsService from '@/services/crm/leads.service';
import { CrmEmptyState } from '@/components/crm/CrmEmptyState';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import { LeadExportModal } from '@/components/crm/LeadExportModal';
import { LeadImportModal } from '@/components/crm/LeadImportModal';

export default function LeadsScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<Lead[]>([]);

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

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <View className="px-4 pb-3 flex-row">
        <Pressable
          className="bg-violet-600 px-4 py-3 rounded-lg"
          onPress={() => router.push('/(tabs)/crm/leads/AddLead' as any)}
        >
          <Text className="text-white font-semibold">Add Lead</Text>
        </Pressable>
        <LeadImportModal onImported={load} />
        <LeadExportModal />
      </View>

      {loading ? (
        <View className="px-4">
          <ListSkeleton rows={6} />
        </View>
      ) : (
        <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
          {leads.length === 0 ? (
            <CrmEmptyState
              icon="person-search"
              title="No Leads Yet"
              description="Create your first lead to start tracking customer interest."
              actionLabel="Create Lead"
              onAction={() => router.push('/(tabs)/crm/leads/AddLead' as any)}
            />
          ) : (
            leads.map(item => (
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
