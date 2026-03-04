import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { AddLeadForm } from '@/components/crm/AddLeadForm';
import { useCrmRouteBase } from '@/components/crm/screens/useCrmRouteBase';

export default function LeadAddScreen() {
  const router = useRouter();
  const { baseHref } = useCrmRouteBase();

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 100 }}>
        <AddLeadForm onSuccessNavigate={() => router.replace(`${baseHref}/leads` as any)} />
      </ScrollView>
    </View>
  );
}
