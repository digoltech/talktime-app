import { ScrollView, Text, View, RefreshControl, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import { useState } from 'react';
import { useRouter } from 'expo-router';

import { SalesSummary } from '@/components/dashboard/SalesSummary';
import { SalesTrends } from '@/components/dashboard/SalesTrends';
import { SalesByMonth } from '@/components/dashboard/SalesByMonth';
import { CommonHeader } from '@/components/common/CommonHeader';
import { Button } from '@/components/ui/Button';

export default function Dashboard() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  const onRefresh = async () => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
    }, 1000);
  };

  const getCurrentGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  const getCurrentDate = () => {
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    };
    return new Date().toLocaleDateString('en-US', options);
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={['top']}>
      {/* Enhanced Header */}
      <View className="mb-4 border-b border-gray-300 dark:border-gray-600 ">
        <CommonHeader title="Analytics" description={getCurrentDate()} />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[isDark ? '#8B5CF6' : '#6366F1']}
            tintColor={isDark ? '#8B5CF6' : '#6366F1'}
            progressBackgroundColor={isDark ? '#1F2937' : '#FFFFFF'}
          />
        }
      >
        <View className="px-4 mb-4 flex-col gap-2">
          <Button
            variant="primary"
            size="small"
            title="Check Inventory Stats"
            onPress={() => router.push('/(tabs)/manager-home/NewPhoneInventory')}
          />
          <Button
            variant="secondary"
            size="small"
            title="Check Sales by store and brand"
            onPress={() => router.push('/(tabs)/manager-home/Analytics')}
          />
        </View>
        {/* Dashboard Components */}
        <View className="gap-4">
          <SalesSummary />
          <SalesTrends />
          <SalesByMonth />
        </View>

        {/* Footer Spacer */}
        <View className="h-4" />

        {/* Last Updated Info */}
        <View className="items-center py-4">
          <Text className="text-xs text-gray-400 dark:text-gray-600">
            Last updated:{' '}
            {new Date().toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
