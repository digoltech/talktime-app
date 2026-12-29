import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import * as M from '@/components/more/moreKit';
import { notifyInfo, notifySuccess } from '@/lib/toast';

export default function PrivacyScreen() {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [lockApp, setLockApp] = useState(true);
  const [maskNumbers, setMaskNumbers] = useState(true);
  const [crashReports, setCrashReports] = useState(false);

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <M.MoreHeader isDark={isDark} onBack={() => router.back()} title="Privacy" />
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40, paddingTop: 4 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={M.soft} className="mb-5 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
          <M.MoreSwitchRow
            isFirst
            icon="lock"
            title="Lock with fingerprint"
            subtitle="Ask when app opens"
            value={lockApp}
            onValueChange={v => {
              setLockApp(v);
              notifySuccess(`App lock ${v ? 'enabled' : 'disabled'}`);
            }}
          />
          <M.MoreSwitchRow
            icon="eye"
            title="Hide customer numbers"
            subtitle="Show 98XXX XX210"
            value={maskNumbers}
            onValueChange={v => {
              setMaskNumbers(v);
              notifySuccess(`Number masking ${v ? 'enabled' : 'disabled'}`);
            }}
          />
          <M.MoreSwitchRow
            icon="bar-chart"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Share crash reports"
            value={crashReports}
            onValueChange={v => {
              setCrashReports(v);
              notifySuccess(`Crash reports ${v ? 'enabled' : 'disabled'}`);
            }}
          />
        </View>

        <View style={M.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
          <M.MoreMenuRow
            isFirst
            icon="lock"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Change password"
            onPress={() => router.push('/auth/forgot-password' as any)}
          />
          <M.MoreMenuRow
            icon="smartphone"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Logged-in devices"
            subtitle="2 phones"
            onPress={() => notifyInfo('Active on this device')}
          />
          <M.MoreMenuRow
            icon="file-text"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Privacy policy"
            onPress={() => router.push('/(tabs)/settings/privacy-policy')}
          />
          <M.MoreMenuRow
            icon="file-text"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Terms of use"
            onPress={() => router.push('/(tabs)/settings/terms')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
