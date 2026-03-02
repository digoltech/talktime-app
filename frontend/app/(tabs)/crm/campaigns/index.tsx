import { useEffect, useMemo, useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { Campaign } from '@/types/crm/campaign.types';

import { notifyError } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import { AdminExportModal } from '@/components/common/AdminExportModal';
import { CampaignCard } from '@/components/crm/CampaignCard';
import { CrmIndexHeader } from '@/components/crm/CrmIndexHeader';
import { CrmEmptyState } from '@/components/crm/CrmEmptyState';
import { ListSkeleton } from '@/components/feedback/ListSkeleton';
import campaignsService from '@/services/crm/campaigns.service';

export default function CampaignsScreen() {
  const router = useRouter();
  const { accessToken, role } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DRAFT' | 'SCHEDULED' | 'SENT' | 'FAILED'>('ALL');
  const [loading, setLoading] = useState(true);

  const allowed = role === 'ADMIN' || role === 'STORE_MANAGER';

  const load = async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await campaignsService.list<any>({}, { accessToken });
      setCampaigns((res.data?.data?.campaigns || []) as Campaign[]);
    } catch (error) {
      notifyError(error, { title: 'Failed to load campaigns' });
      setCampaigns([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (allowed) load();
  }, [accessToken, role]);

  if (!allowed) return <Redirect href={'/(tabs)/crm' as any} />;

  const filteredCampaigns = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return campaigns.filter(item => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) {
        return false;
      }

      if (!normalizedSearch) {
        return true;
      }

      const haystack = [item.title, item.message, item.status, item.createdBy?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(normalizedSearch);
    });
  }, [campaigns, search, statusFilter]);

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CrmIndexHeader
        addAction={{
          button: {
            title: 'Add',
            icon: 'plus',
            onPress: () => router.push('/(tabs)/crm/campaigns/AddCampaign' as any),
          },
        }}
        importAction={{
          button: {
            title: 'Import',
            icon: 'upload',
            disabled: true,
            onPress: () => {},
          },
        }}
        exportAction={{
          render: (
            <AdminExportModal
              buttonLabel="Export"
              endpoint="/campaigns/export"
              filters={{
                ...(search.trim() ? { search: search.trim() } : {}),
                ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
              }}
              fullWidth
              title="Export Campaigns"
            />
          ),
        }}
        search={search}
        onSearchChange={setSearch}
        placeholder="Search by title, message, creator, or status"
        isDark={isDark}
        filterSlot={
          <ScrollView className="px-4 mb-3" horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row justify-center bg-white dark:bg-gray-900 rounded-lg">
              {(['ALL', 'DRAFT', 'SCHEDULED', 'SENT', 'FAILED'] as const).map(status => (
                <Pressable
                  key={status}
                  onPress={() => setStatusFilter(status)}
                  className={`mr-2 px-4 py-3 rounded-lg ${statusFilter === status ? 'bg-violet-600' : 'bg-gray-200 dark:bg-gray-800'}`}
                >
                  <Text
                    className={`${statusFilter === status ? 'text-white' : 'text-gray-800 dark:text-gray-200'} text-xs font-semibold`}
                  >
                    {status}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        }
      />
      {loading ? (
        <View className="px-4">
          <ListSkeleton rows={5} />
        </View>
      ) : (
        <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
          {filteredCampaigns.length === 0 ? (
            <CrmEmptyState
              icon="record-voice-over"
              title="No Campaigns Yet"
              description="Create a campaign and add recipients to start outreach."
              actionLabel="Create Campaign"
              onAction={() => router.push('/(tabs)/crm/campaigns/AddCampaign' as any)}
            />
          ) : (
            filteredCampaigns.map(item => (
              <CampaignCard
                key={item.id}
                item={item}
                onPress={() => router.push(`/(tabs)/crm/campaigns/CampaignProfile?id=${item.id}` as any)}
              />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}
