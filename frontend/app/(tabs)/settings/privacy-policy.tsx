import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, ScrollView, Text, View } from 'react-native';

import * as M from '@/components/more/moreKit';

export function LegalDocumentScreen({ initialTab = 'privacy' }: { initialTab?: 'privacy' | 'terms' }) {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [tab, setTab] = useState<'privacy' | 'terms'>(initialTab);

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <M.MoreHeader
        isDark={isDark}
        onBack={() => router.back()}
        title={tab === 'privacy' ? 'Privacy policy' : 'Terms of use'}
      />

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40, paddingTop: 4 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="mb-4 flex-row justify-between">
          {(
            [
              ['privacy', 'Privacy policy'],
              ['terms', 'Terms of use'],
            ] as const
          ).map(([key, label]) => {
            const active = tab === key;
            return (
              <Pressable
                key={key}
                onPress={() => setTab(key)}
                style={active ? undefined : M.soft}
                className={`h-10 w-[48.5%] items-center justify-center rounded-full ${
                  active ? 'bg-[#5B4BFF]' : 'bg-white dark:bg-gray-900'
                }`}
              >
                <Text className={`text-[14px] font-bold ${active ? 'text-white' : M.ink}`}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={M.soft} className="rounded-[24px] bg-white p-5 dark:bg-gray-900">
          {tab === 'privacy' ? (
            <>
              <Text className={`text-[17px] font-extrabold ${M.ink}`}>What we keep</Text>
              <Text className={`mt-2 text-[14px] leading-6 ${M.muted}`}>
                Customer name, mobile number and bills are saved to run the store. ID photos for old phones are kept
                safe and only managers can see them.
              </Text>
              <Text className={`mt-5 text-[17px] font-extrabold ${M.ink}`}>Who can see it</Text>
              <Text className={`mt-2 text-[14px] leading-6 ${M.muted}`}>
                Staff see their own store only. The owner sees all stores.
              </Text>
            </>
          ) : (
            <>
              <Text className={`text-[17px] font-extrabold ${M.ink}`}>Store usage</Text>
              <Text className={`mt-2 text-[14px] leading-6 ${M.muted}`}>
                TalkTime Mobile is intended for authorized store staff, managers, and owners to manage inventory,
                billing, trade-ins, and customer follow-ups.
              </Text>
              <Text className={`mt-5 text-[17px] font-extrabold ${M.ink}`}>Account responsibility</Text>
              <Text className={`mt-2 text-[14px] leading-6 ${M.muted}`}>
                Keep your login credentials secure and log out when sharing store devices.
              </Text>
            </>
          )}
          <Text className={`mt-5 text-[12px] ${M.muted}`}>Last updated: Dec 2026</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function PrivacyPolicyScreen() {
  return <LegalDocumentScreen initialTab="privacy" />;
}
