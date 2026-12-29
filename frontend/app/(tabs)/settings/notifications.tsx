import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { notifySuccess } from '@/lib/toast';
import * as M from '@/components/more/moreKit';

export default function NotificationSettingsScreen() {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [prefs, setPrefs] = useState({
    campaigns: false,
    discounts: true,
    followUps: true,
    lowStock: true,
    muteNight: true,
    oldPhone: true,
    sound: true,
  });

  const toggle = (key: keyof typeof prefs, label: string) => {
    setPrefs(prev => {
      const next = { ...prev, [key]: !prev[key] };
      notifySuccess(`${label} ${next[key] ? 'enabled' : 'muted'}`);
      return next;
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <M.MoreHeader isDark={isDark} onBack={() => router.back()} title="Notifications" />
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40, paddingTop: 4 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={M.soft} className="mb-6 overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
          <M.MoreSwitchRow
            isFirst
            icon="check"
            iconBg="bg-[#E8F8EE]"
            iconColor="#15803D"
            title="Discount answers"
            subtitle="When manager decides"
            value={prefs.discounts}
            onValueChange={() => toggle('discounts', 'Discount answers')}
          />
          <M.MoreSwitchRow
            icon="phone"
            iconBg="bg-[#FDF3E3]"
            iconColor="#B45309"
            title="Follow-up reminders"
            subtitle="15 min before"
            value={prefs.followUps}
            onValueChange={() => toggle('followUps', 'Follow-up reminders')}
          />
          <M.MoreSwitchRow
            icon="repeat"
            title="Old phone price ready"
            value={prefs.oldPhone}
            onValueChange={() => toggle('oldPhone', 'Old phone price ready')}
          />
          <M.MoreSwitchRow
            icon="box"
            iconBg="bg-[#FDF3E3]"
            iconColor="#B45309"
            title="Low stock"
            value={prefs.lowStock}
            onValueChange={() => toggle('lowStock', 'Low stock')}
          />
          <M.MoreSwitchRow
            icon="send"
            title="Campaign results"
            value={prefs.campaigns}
            onValueChange={() => toggle('campaigns', 'Campaign results')}
          />
        </View>

        <Text className={`mb-2.5 text-[18px] font-extrabold ${M.ink}`}>Quiet time</Text>
        <View style={M.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
          <M.MoreSwitchRow
            isFirst
            icon="clock"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Mute at night"
            subtitle="10 PM – 8 AM"
            value={prefs.muteNight}
            onValueChange={() => toggle('muteNight', 'Mute at night')}
          />
          <M.MoreSwitchRow
            icon="zap"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Sound"
            value={prefs.sound}
            onValueChange={() => toggle('sound', 'Sound')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
