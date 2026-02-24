import { useEffect, useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { Campaign } from '@/types/crm/campaign.types';

import { notifyError } from '@/lib/toast';
import { useAuth } from '@/context/AuthContext';
import { CampaignCard } from '@/components/crm/CampaignCard';
import { CommonHeader } from '@/components/common/CommonHeader';
import campaignsService from '@/services/crm/campaigns.service';

export default function CampaignsScreen() {
  const router = useRouter();
  const { accessToken, role } = useAuth();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  const allowed = role === 'ADMIN' || role === 'STORE_MANAGER';

  const load = async () => {
    if (!accessToken) return;
    try {
      const res = await campaignsService.list<any>({}, { accessToken });
      setCampaigns((res.data?.data?.campaigns || []) as Campaign[]);
    } catch (error) {
      notifyError(error, { title: 'Failed to load campaigns' });
      setCampaigns([]);
    }
  };

  useEffect(() => {
    if (allowed) load();
  }, [accessToken, role]);

  if (!allowed) return <Redirect href="/(tabs)/sales" />;

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="Campaigns" description="Manage CRM campaigns" />
      <View className="px-4 pb-3">
        <Pressable
          className="bg-violet-600 px-4 py-3 rounded-lg"
          onPress={() => router.push('/(tabs)/sales/campaigns/AddCampaign' as any)}
        >
          <Text className="text-white font-semibold">Create Campaign</Text>
        </Pressable>
      </View>
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 120 }}>
        {campaigns.length === 0 ? (
          <Text className="text-gray-600 dark:text-gray-300">No campaigns found.</Text>
        ) : (
          campaigns.map(item => (
            <CampaignCard
              key={item.id}
              item={item}
              onPress={() => router.push(`/(tabs)/sales/campaigns/CampaignProfile?id=${item.id}` as any)}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
