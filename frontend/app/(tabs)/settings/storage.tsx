import { Paths } from 'expo-file-system';
import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { notifySuccess } from '@/lib/toast';
import * as M from '@/components/more/moreKit';
import { get as getStored, set as saveStored } from '@/lib/storage';

const formatBytes = (bytes: number) => {
  if (!bytes || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  return `${Math.max(1, Math.round(kb))} KB`;
};

const dirSizeBytes = (dir: any): number => {
  try {
    if (!dir || !dir.exists) return 0;
    let total = 0;
    for (const entry of dir.list()) {
      if (typeof entry?.size === 'number') {
        total += entry.size;
      } else if (typeof entry?.list === 'function') {
        total += dirSizeBytes(entry);
      }
    }
    return total;
  } catch {
    return 0;
  }
};

export default function StorageScreen() {
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [wifiOnly, setWifiOnly] = useState(true);
  const [offlineBills, setOfflineBills] = useState(true);
  const [cacheBytes, setCacheBytes] = useState(0);
  const [docsBytes, setDocsBytes] = useState(0);

  useEffect(() => {
    void getStored('pref_wifi_photos').then(v => {
      if (v !== null) setWifiOnly(v === 'true');
    });
    void getStored('pref_offline_bills').then(v => {
      if (v !== null) setOfflineBills(v === 'true');
    });
  }, []);

  const measureStorage = useCallback(async () => {
    if (Platform.OS === 'web') {
      try {
        let localBytes = 0;
        if (typeof window !== 'undefined' && window.localStorage) {
          for (let i = 0; i < window.localStorage.length; i++) {
            const k = window.localStorage.key(i);
            if (!k) continue;
            const v = window.localStorage.getItem(k) || '';
            localBytes += (k.length + v.length) * 2;
          }
        }
        const est =
          typeof navigator !== 'undefined' && navigator.storage?.estimate ? await navigator.storage.estimate() : null;
        const totalUsage = Number(est?.usage ?? localBytes);
        setCacheBytes(Math.max(0, totalUsage - localBytes));
        setDocsBytes(localBytes);
      } catch {
        setCacheBytes(0);
        setDocsBytes(0);
      }
      return;
    }

    setCacheBytes(dirSizeBytes(Paths.cache));
    setDocsBytes(dirSizeBytes(Paths.document));
  }, []);

  useFocusEffect(
    useCallback(() => {
      void measureStorage();
    }, [measureStorage]),
  );

  const clearCache = async () => {
    try {
      if (Platform.OS === 'web') {
        if (typeof caches !== 'undefined') {
          const keys = await caches.keys();
          await Promise.all(keys.map(k => caches.delete(k)));
        }
      } else if (Paths.cache.exists) {
        for (const entry of Paths.cache.list()) {
          try {
            entry.delete();
          } catch {
            // Skip locked cache entries
          }
        }
      }
    } finally {
      await measureStorage();
      notifySuccess('Cache cleared');
    }
  };

  const totalBytes = cacheBytes + docsBytes;
  const cachePct = totalBytes > 0 ? Math.round((cacheBytes / totalBytes) * 100) : 0;
  const docsPct = totalBytes > 0 ? 100 - cachePct : 0;

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      <M.MoreHeader isDark={isDark} onBack={() => router.back()} title="Storage" />

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 24, paddingTop: 4 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={M.soft} className="mb-5 rounded-[24px] bg-white p-5 dark:bg-gray-900">
          <Text className={`text-[13px] font-medium ${M.muted}`}>Used on this device</Text>
          <Text className={`mt-1 text-[28px] font-extrabold ${M.ink}`}>{formatBytes(totalBytes)}</Text>

          <View className="mt-4 h-2.5 flex-row overflow-hidden rounded-full bg-[#F3F2F8] dark:bg-gray-800">
            {docsPct > 0 && <View className="bg-[#5B4BFF]" style={{ width: `${docsPct}%` }} />}
            {cachePct > 0 && <View className="bg-[#A59BFF]" style={{ width: `${cachePct}%` }} />}
          </View>

          <View className="mt-3 flex-row flex-wrap gap-4">
            <Text className={`text-[12px] ${M.muted}`}>● App data {formatBytes(docsBytes)}</Text>
            <Text className={`text-[12px] ${M.muted}`}>● Cache {formatBytes(cacheBytes)}</Text>
          </View>
        </View>

        <View style={M.soft} className="overflow-hidden rounded-[24px] bg-white dark:bg-gray-900">
          <M.MoreSwitchRow
            isFirst
            icon="image"
            title="Download photos on Wi-Fi"
            value={wifiOnly}
            onValueChange={v => {
              setWifiOnly(v);
              void saveStored('pref_wifi_photos', String(v));
            }}
          />
          <M.MoreSwitchRow
            icon="file-text"
            iconBg="bg-[#F3F2F8] dark:bg-gray-800"
            iconColor={isDark ? '#FFFFFF' : '#15121F'}
            title="Keep bills offline"
            subtitle="Last 30 days"
            value={offlineBills}
            onValueChange={v => {
              setOfflineBills(v);
              void saveStored('pref_offline_bills', String(v));
            }}
          />
        </View>
      </ScrollView>

      <View className="px-5 pb-5">
        <Pressable
          onPress={() => void clearCache()}
          style={M.soft}
          className="h-14 flex-row items-center justify-center rounded-full bg-[#EEECFF]"
        >
          <Feather name="trash-2" size={17} color="#5B4BFF" />
          <Text className="ml-2 text-[15px] font-bold text-[#5B4BFF]">Clear {formatBytes(cacheBytes)} of cache</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
