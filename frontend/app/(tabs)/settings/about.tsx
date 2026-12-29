import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { notifyInfo } from '@/lib/toast';
import * as M from '@/components/more/moreKit';

export default function AboutScreen() {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <M.MoreHeader isDark={isDark} onBack={() => router.back()} title="About" />

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, paddingTop: 24 }}>
        <View className="mb-7 items-center">
          <View style={M.soft} className="mb-4 h-20 w-20 items-center justify-center rounded-[24px] bg-[#5B4BFF]">
            <Feather name="smartphone" size={34} color="#FFFFFF" />
          </View>
          <Text className={`text-[26px] font-extrabold ${M.ink}`}>TalkTime Mobile</Text>
          <Text className={`mt-1 text-[13px] ${M.muted}`}>Badhu shakya chhe · Version 2.0.0</Text>
        </View>

        <View style={M.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
          <M.MoreMenuRow
            isFirst
            icon="file-text"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Terms of use"
            onPress={() => router.push('/(tabs)/settings/terms')}
          />
          <M.MoreMenuRow
            icon="lock"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Privacy policy"
            onPress={() => router.push('/(tabs)/settings/privacy-policy')}
          />
          <M.MoreMenuRow
            icon="star"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Rate the app"
            onPress={() => notifyInfo('Thank you for using TalkTime Mobile!')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
