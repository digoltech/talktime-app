import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView } from 'react-native';

import { CommonHeader } from '@/components/common/CommonHeader';
import { AddLeadForm } from '@/components/crm/AddLeadForm';

export default function AddLeadScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <CommonHeader title="Add Lead" description="Create a new customer lead" showBackButton />
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 100 }}>
        <AddLeadForm onSuccessNavigate={() => router.replace('/(tabs)/crm/leads' as any)} />
      </ScrollView>
    </SafeAreaView>
  );
}
