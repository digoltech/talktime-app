import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { Image, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { notifyInfo } from '@/lib/toast';
import * as M from '@/components/more/moreKit';

export default function AboutScreen() {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const logo = isDark ? require('@/assets/images/dark-logo.png') : require('@/assets/images/light-logo.png');

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <M.MoreHeader isDark={isDark} onBack={() => router.back()} title="About" />

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, paddingTop: 24 }}>
        <View className="mb-7 items-center">
          <Image
            source={logo}
            accessibilityLabel="Talk Time Mobile"
            resizeMode="contain"
            style={{ height: 84, marginBottom: 12, width: 180 }}
          />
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
