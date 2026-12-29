import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { notifySuccess } from '@/lib/toast';
import * as M from '@/components/more/moreKit';

export default function StorageScreen() {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [wifiOnly, setWifiOnly] = useState(true);
  const [offlineBills, setOfflineBills] = useState(true);
  const [cacheMb, setCacheMb] = useState(120);

  const clearCache = () => {
    setCacheMb(0);
    notifySuccess('Cache cleared');
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <M.MoreHeader isDark={isDark} onBack={() => router.back()} title="Storage" />

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 24, paddingTop: 4 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={M.soft} className="mb-5 rounded-[24px] bg-white p-5 dark:bg-gray-900">
          <Text className={`text-[13px] font-medium ${M.muted}`}>Used on this phone</Text>
          <Text className={`mt-1 text-[28px] font-extrabold ${M.ink}`}>{292 + cacheMb} MB</Text>

          <View className="mt-4 h-2.5 flex-row overflow-hidden rounded-full bg-[#F3F2F8] dark:bg-gray-800">
            <View className="w-[46%] bg-[#5B4BFF]" />
            <View className="w-[24%] bg-[#A59BFF]" />
            <View className="w-[14%] bg-[#D1D5DB]" />
          </View>

          <View className="mt-3 flex-row flex-wrap gap-4">
            <Text className={`text-[12px] ${M.muted}`}>● Photos 190 MB</Text>
            <Text className={`text-[12px] ${M.muted}`}>● Bills 92 MB</Text>
            <Text className={`text-[12px] ${M.muted}`}>● Other {cacheMb} MB</Text>
          </View>
        </View>

        <View style={M.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
          <M.MoreSwitchRow
            isFirst
            icon="image"
            title="Download photos on Wi-Fi"
            value={wifiOnly}
            onValueChange={setWifiOnly}
          />
          <M.MoreSwitchRow
            icon="file-text"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Keep bills offline"
            subtitle="Last 30 days"
            value={offlineBills}
            onValueChange={setOfflineBills}
          />
        </View>
      </ScrollView>

      <View className="px-5 pb-5">
        <Pressable
          onPress={clearCache}
          style={M.soft}
          className="h-14 flex-row items-center justify-center rounded-full bg-[#EEECFF]"
        >
          <Feather name="trash-2" size={17} color="#5B4BFF" />
          <Text className="ml-2 text-[15px] font-bold text-[#5B4BFF]">Clear {cacheMb} MB of cache</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
