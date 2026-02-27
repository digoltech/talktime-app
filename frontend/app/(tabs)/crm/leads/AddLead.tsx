import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { AddLeadForm } from '@/components/crm/AddLeadForm';

export default function AddLeadScreen() {
  const router = useRouter();

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView className="px-4" contentContainerStyle={{ paddingBottom: 100 }}>
        <AddLeadForm onSuccessNavigate={() => router.replace('/(tabs)/crm/leads' as any)} />
      </ScrollView>
    </View>
  );
}
