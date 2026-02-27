import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { Lead } from '@/types/crm/lead.types';

import { notifyError } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import { LeadCard } from '@/components/crm/LeadCard';
import leadsService from '@/services/crm/leads.service';
import { CommonHeader } from '@/components/common/CommonHeader';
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
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="Leads" description="Track and manage sales leads" />

      <View className="px-4 pb-3 flex-row">
        <Pressable
          className="bg-violet-600 px-4 py-3 rounded-lg"
          onPress={() => router.push('/(tabs)/sales/leads/AddLead' as any)}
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
            <Text className="text-gray-600 dark:text-gray-300">No leads found.</Text>
          ) : (
            leads.map(item => (
              <LeadCard
                key={item.id}
                item={item}
                onPress={() => router.push(`/(tabs)/sales/leads/LeadProfile?id=${item.id}` as any)}
              />
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
