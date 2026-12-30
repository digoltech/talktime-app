import { useColorScheme } from 'nativewind';
import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import * as M from '@/components/more/moreKit';
import { useAuth } from '@/context/AuthContext';
import storesService from '@/services/stores.service';
import { scheduleAfterRender } from '@/utils/scheduleAfterRender';
import { notifyError, notifyInfo, notifySuccess } from '@/lib/toast';

export default function WhatsAppConfigScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { accessToken, role, storeId: authStoreId } = useAuth();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const effectiveStoreId = role === 'STORE_MANAGER' && authStoreId ? String(authStoreId) : id;
  const isAdmin = role === 'ADMIN';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [provider, setProvider] = useState<'gupshup' | 'meta'>('meta');

  const [storeName, setStoreName] = useState('');
  const [isConfigured, setIsConfigured] = useState(false);
  const [hasAccessToken, setHasAccessToken] = useState(false);
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [businessAccId, setBusinessAccId] = useState('');
  const [accessKey, setAccessKey] = useState('');
  const [showKey, setShowKey] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken || !effectiveStoreId) return;
    try {
      setLoading(true);
      const res = await storesService.getWhatsAppConfig<any>(effectiveStoreId, { accessToken });
      const data = res.data?.data ?? res.data;
      setStoreName(String(data?.storeName || 'Store'));
      setIsConfigured(Boolean(data?.isConfigured));
      setHasAccessToken(Boolean(data?.hasAccessToken));
      setPhoneNumberId(String(data?.whatsappPhoneNumberId || ''));
      setBusinessAccId(String(data?.whatsappBusinessAccId || ''));
      setAccessKey('');
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to load WhatsApp config.' });
    } finally {
      setLoading(false);
    }
  }, [accessToken, effectiveStoreId]);

  useEffect(() => {
    return scheduleAfterRender(() => {
      void load();
    });
  }, [load]);

  const handleSave = async () => {
    if (!isAdmin) {
      notifyInfo('Owner only', 'Only the owner can change WhatsApp API credentials.');
      return;
    }
    if (!effectiveStoreId || !accessToken) return;
    if (!phoneNumberId.trim() || !businessAccId.trim() || !accessKey.trim()) {
      notifyError('Enter Phone number ID, Business account ID, and Access key.', { title: 'Missing fields' });
      return;
    }
    try {
      setSaving(true);
      await storesService.updateWhatsAppConfig(
        effectiveStoreId,
        {
          whatsappAccessToken: accessKey.trim(),
          whatsappBusinessAccId: businessAccId.trim(),
          whatsappPhoneNumberId: phoneNumberId.trim(),
        },
        { accessToken },
      );
      notifySuccess('WhatsApp connected');
      await load();
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to update WhatsApp configuration.' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!effectiveStoreId || !accessToken) return;
    try {
      setTesting(true);
      const res = await storesService.testWhatsAppConfig<any>(effectiveStoreId, { accessToken });
      const ok = res.data?.success !== false;
      if (ok) {
        notifySuccess('WhatsApp connection verified');
      } else {
        notifyError(res.data?.message || 'Test failed');
      }
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to test WhatsApp connection.' });
    } finally {
      setTesting(false);
    }
  };

  const handleClear = async () => {
    if (!effectiveStoreId || !accessToken || !isAdmin) return;
    try {
      setSaving(true);
      await storesService.clearWhatsAppConfig(effectiveStoreId, { accessToken });
      notifySuccess('WhatsApp disconnected');
      await load();
    } catch (error) {
      notifyError(error, { fallbackMessage: 'Failed to clear WhatsApp configuration.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F3F2F8] dark:bg-gray-950">
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 py-3.5">
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text className="text-[16px] font-semibold text-[#5B4BFF]">Cancel</Text>
        </Pressable>
        <Text className={`text-[18px] font-extrabold ${M.ink}`}>WhatsApp</Text>
        {isAdmin ? (
          <Pressable disabled={saving || loading} onPress={() => void handleSave()} hitSlop={10}>
            <Text className={`text-[16px] font-extrabold ${saving || loading ? 'text-[#A59DFF]' : 'text-[#5B4BFF]'}`}>
              {saving ? 'Saving…' : 'Save'}
            </Text>
          </Pressable>
        ) : (
          <View className="w-12" />
        )}
      </View>

      {loading ? (
        <ActivityIndicator size="small" color="#5B4BFF" className="my-12" />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 40, paddingTop: 6 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Connection Status Card */}
          <View style={M.soft} className="mb-5 flex-row items-center rounded-[24px] bg-white p-4 dark:bg-gray-900">
            <View className="mr-3.5 h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F8EE] dark:bg-emerald-950/50">
              <Feather name="message-circle" size={22} color="#15803D" />
            </View>
            <View className="mr-2 min-w-0 flex-1">
              <Text className={`text-[16px] font-extrabold ${M.ink}`}>
                {isConfigured ? 'Connected' : 'Not connected'}
              </Text>
              <Text numberOfLines={2} className={`mt-0.5 text-[12px] ${M.muted}`}>
                {isConfigured
                  ? `${storeName} · Phone ID ${phoneNumberId}`
                  : `Set up WhatsApp Cloud API for ${storeName}`}
              </Text>
            </View>
            <View className={`rounded-full px-3 py-1 ${isConfigured ? 'bg-[#E8F8EE]' : 'bg-[#FDF3E3]'}`}>
              <Text className={`text-[12px] font-bold ${isConfigured ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                {isConfigured ? '• Live' : '• Setup'}
              </Text>
            </View>
          </View>

          {/* Provider cards */}
          <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>Provider</Text>
          <View className="mb-5 flex-row justify-between">
            {(['meta', 'gupshup'] as const).map(item => {
              const active = provider === item;
              return (
                <Pressable
                  key={item}
                  onPress={() => {
                    setProvider(item);
                    if (item === 'gupshup') {
                      notifyInfo('Meta Cloud API active', 'TalkTime backend sends messages through Meta WhatsApp API.');
                    }
                  }}
                  style={active ? undefined : M.soft}
                  className={`h-14 w-[48.5%] items-center justify-center rounded-[18px] bg-white dark:bg-gray-900 ${
                    active ? 'border-2 border-[#5B4BFF]' : ''
                  }`}
                >
                  <Text className={`text-[15px] font-bold ${M.ink}`}>{item === 'meta' ? 'Meta' : 'Gupshup'}</Text>
                  {active && (
                    <View className="absolute -right-1.5 -top-1.5 h-5 w-5 items-center justify-center rounded-full bg-[#5B4BFF]">
                      <Feather name="check" size={12} color="#FFFFFF" />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>

          <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>Phone number ID</Text>
          <View style={M.soft} className="mb-4 h-14 justify-center rounded-[18px] bg-white px-4 dark:bg-gray-900">
            <TextInput
              editable={isAdmin}
              value={phoneNumberId}
              onChangeText={setPhoneNumberId}
              placeholder="e.g. 109800000442"
              placeholderTextColor="#9A96AE"
              style={{ minWidth: 0 }}
              className={`text-[15px] font-semibold ${M.ink}`}
            />
          </View>

          <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>Business account ID</Text>
          <View style={M.soft} className="mb-4 h-14 justify-center rounded-[18px] bg-white px-4 dark:bg-gray-900">
            <TextInput
              editable={isAdmin}
              value={businessAccId}
              onChangeText={setBusinessAccId}
              placeholder="Enter Meta WABA ID"
              placeholderTextColor="#9A96AE"
              style={{ minWidth: 0 }}
              className={`text-[15px] font-semibold ${M.ink}`}
            />
          </View>

          <Text className={`mb-2 text-[13px] font-bold ${M.muted}`}>Access key</Text>
          <View
            style={M.soft}
            className="mb-3 h-14 flex-row items-center rounded-[18px] bg-white px-4 dark:bg-gray-900"
          >
            <TextInput
              editable={isAdmin}
              value={accessKey}
              onChangeText={setAccessKey}
              secureTextEntry={!showKey}
              autoCapitalize="none"
              placeholder={
                hasAccessToken ? '•••••••••••••••• (enter new key to update)' : 'Paste permanent access token'
              }
              placeholderTextColor="#9A96AE"
              style={{ minWidth: 0 }}
              className={`mr-2 flex-1 text-[15px] font-semibold ${M.ink}`}
            />
            <Pressable onPress={() => setShowKey(s => !s)} hitSlop={8}>
              <Feather name={showKey ? 'eye-off' : 'eye'} size={18} color={isDark ? '#A59DFF' : '#5B4BFF'} />
            </Pressable>
          </View>

          <Text className={`mb-8 text-[12px] leading-5 ${M.muted}`}>
            Only the owner can change these. Manager can send a test message.
          </Text>

          <Pressable
            disabled={testing}
            onPress={() => void handleTest()}
            className="h-14 flex-row items-center justify-center rounded-full bg-[#EEECFF] dark:bg-violet-950/50"
          >
            <Feather name="send" size={17} color="#5B4BFF" />
            <Text className="ml-2 text-[15px] font-extrabold text-[#5B4BFF]">
              {testing ? 'Testing connection…' : 'Send test message'}
            </Text>
          </Pressable>

          {isAdmin && isConfigured && (
            <Pressable onPress={() => void handleClear()} className="mt-4 items-center py-2">
              <Text className="text-[13px] font-bold text-[#D93025]">Disconnect WhatsApp</Text>
            </Pressable>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
