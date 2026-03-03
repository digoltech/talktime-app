import { View, Text, Image, Pressable, ScrollView, Linking, Alert } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import * as Application from 'expo-application';
import { notifyError, notifyInfo } from '@/lib/toast';
import { CommonHeader } from '@/components/common/CommonHeader';
export default function AboutScreen() {
  const appVersion = Application.nativeApplicationVersion || '1.0.0';
  const buildNumber = Application.nativeBuildVersion || '100';

  const handleLink = (url: string) => {
    Linking.openURL(url).catch(() => notifyError('Could not open link', { title: 'Error' }));
  };

  const checkForUpdates = () => {
    notifyInfo('Checking...', 'You are on the latest version.');
  };

  const InfoRow = ({ label, value }: { label: string; value: string }) => (
    <View className="flex-row justify-between py-3 border-b border-gray-100 dark:border-gray-800 last:border-0">
      <Text className="text-gray-500 dark:text-gray-400">{label}</Text>
      <Text className="font-medium text-gray-900 dark:text-white">{value}</Text>
    </View>
  );

  return (
    <ScrollView className="flex-1 bg-gray-50 dark:bg-gray-950 px-6" showsVerticalScrollIndicator={false}>
      {/* <CommonHeader title="About" description="Version and app information" showBackButton /> */}
      {/* Brand Header */}
      <View className="items-center mb-10">
        <View className="w-24 h-24 bg-white dark:bg-gray-900 rounded-3xl items-center justify-center shadow-sm border border-gray-200 dark:border-gray-800 mb-6">
          {/* Replace Icon with your actual logo image if available */}
          <FontAwesome name="cube" size={48} color="#8B5CF6" />
        </View>
        <Text className="text-3xl font-bold text-gray-900 dark:text-white mb-1">Talktime App</Text>
        <Text className="text-gray-500 dark:text-gray-400">Shop Management Solution</Text>
      </View>

      {/* App Details */}
      <View className="bg-white dark:bg-gray-900 rounded-2xl px-5 py-2 shadow-sm border border-gray-100 dark:border-gray-800 mb-6">
        <InfoRow label="Version" value={appVersion} />
        <InfoRow label="Build Number" value={buildNumber} />
        <InfoRow label="Environment" value="Production" />
      </View>

      {/* Actions */}
      <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 mb-8 overflow-hidden">
        <Pressable
          onPress={checkForUpdates}
          className="p-4 flex-row justify-between items-center active:bg-gray-50 dark:active:bg-gray-800 border-b border-gray-100 dark:border-gray-800"
        >
          <Text className="text-blue-600 font-medium">Check for Updates</Text>
          <FontAwesome name="refresh" size={14} color="#2563EB" />
        </Pressable>
        <Pressable
          onPress={() => Alert.alert("What's New", '• Improved performance\n• Dark mode support\n• Enhanced settings')}
          className="p-4 flex-row justify-between items-center active:bg-gray-50 dark:active:bg-gray-800"
        >
          <Text className="text-gray-900 dark:text-white">What's New</Text>
          <FontAwesome name="chevron-right" size={12} color="#9CA3AF" />
        </Pressable>
      </View>

      {/* Footer / Legal */}
      <View className="items-center pb-10">
        <View className="flex-row space-x-6 mb-4">
          <Pressable onPress={() => handleLink('https://example.com/terms')}>
            <Text className="text-gray-500 text-xs px-2">Terms of Service</Text>
          </Pressable>
          <Pressable onPress={() => handleLink('https://example.com/privacy')}>
            <Text className="text-gray-500 text-xs px-2">Privacy Policy</Text>
          </Pressable>
        </View>
        <Text className="text-gray-400 text-xs">© 2025 The One Branding. All rights reserved.</Text>
      </View>
    </ScrollView>
  );
}
