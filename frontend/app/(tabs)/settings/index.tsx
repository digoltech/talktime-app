import { useState } from 'react';
import { Modal } from 'react-native';
import { useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { StatusBar } from 'expo-status-bar';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Platform, Text, View, ScrollView, Pressable } from 'react-native';

import { useAuth } from '@/context/AuthContext';

const Settings = () => {
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const { colorScheme, setColorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { logout } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.replace('/auth/login');
  };

  const SettingsItem = ({
    icon,
    iconColor = '#6B7280',
    isLast = false,
    onPress,
    subtitle,
    title,
  }: {
    icon: any;
    title: string;
    subtitle: string;
    onPress: () => void;
    isLast?: boolean;
    iconColor?: string;
  }) => (
    <Pressable
      className={`px-4 py-6 flex-row items-center justify-between ${
        !isLast ? 'border-b border-gray-100 dark:border-gray-800' : ''
      }`}
      onPress={onPress}
    >
      <View className="flex-row items-center flex-1">
        <View className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 items-center justify-center mr-3">
          <FontAwesome name={icon as any} size={18} color={iconColor} />
        </View>
        <View className="flex-1">
          <Text className="text-base font-medium text-gray-900 dark:text-white">{title}</Text>
          <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{subtitle}</Text>
        </View>
      </View>
      <FontAwesome name="chevron-right" size={12} color="#9CA3AF" />
    </Pressable>
  );

  return (
    <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* Header */}
        <View className="px-6 pt-8 pb-6">
          <Text className="text-3xl font-bold text-gray-900 dark:text-white">Settings</Text>
          <Text className="text-gray-500 dark:text-gray-400 text-base mt-2">Customize your app experience</Text>
        </View>

        {/* Preferences Section */}
        <View className="mx-4 mb-6">
          <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-3 px-1 tracking-wide uppercase">
            Preferences
          </Text>
          <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800">
            {/* UPDATED ROUTES HERE */}
            <SettingsItem
              icon="user"
              title="Profile"
              subtitle="View and edit your profile information"
              iconColor="#3B82F6"
              onPress={() => router.push('/(tabs)/settings/profile')}
            />
            <SettingsItem
              icon="bell"
              title="Notifications"
              subtitle="Manage alerts and sounds"
              iconColor="#F59E0B"
              onPress={() => router.push('/(tabs)/settings/notifications')}
            />
            <SettingsItem
              icon="shield"
              title="Privacy & Security"
              subtitle="Data protection settings"
              iconColor="#10B981"
              onPress={() => router.push('/(tabs)/settings/privacy')}
            />
            <SettingsItem
              icon="database"
              title="Storage"
              subtitle="Manage app data usage"
              iconColor="#6366F1"
              onPress={() => router.push('/(tabs)/settings/storage')}
              isLast
            />
          </View>
        </View>

        {/* Theme Settings (Kept Inline as requested) */}
        <View className="mx-4 mb-6">
          <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-3 px-1 tracking-wide uppercase">
            Appearance
          </Text>
          <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 px-5 py-5">
            <View className="flex-row items-center mb-4">
              <View className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-900 items-center justify-center mr-3">
                <FontAwesome name="paint-brush" size={14} color="#3B82F6" />
              </View>
              <View className="flex-1">
                <Text className="text-base font-semibold text-gray-900 dark:text-white">Theme</Text>
                <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                  Choose your preferred appearance
                </Text>
              </View>
            </View>
            <View className="flex-row justify-between mt-2">
              <Pressable
                onPress={() => setColorScheme('light')}
                className={`flex-1 py-2 mr-2 rounded-xl items-center border ${
                  colorScheme === 'light'
                    ? 'bg-purple-500 border-purple-600'
                    : 'bg-gray-100 dark:bg-gray-800 border-gray-300 dark:border-gray-700'
                }`}
              >
                <Text
                  className={`font-medium ${colorScheme === 'light' ? 'text-white' : 'text-gray-800 dark:text-white'}`}
                >
                  Light
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setColorScheme('dark')}
                className={`flex-1 py-2 ml-2 rounded-xl items-center border ${
                  colorScheme === 'dark'
                    ? 'bg-purple-500 border-purple-600'
                    : 'bg-gray-100 dark:bg-gray-800 border-gray-300 dark:border-gray-700'
                }`}
              >
                <Text
                  className={`font-medium ${colorScheme === 'dark' ? 'text-white' : 'text-gray-800 dark:text-white'}`}
                >
                  Dark
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Support Section */}
        <View className="mx-4 mb-6">
          <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-3 px-1 tracking-wide uppercase">
            Support
          </Text>
          <View className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800">
            {/* UPDATED ROUTES HERE */}
            <SettingsItem
              icon="question-circle"
              title="Help Center"
              subtitle="Get support and tutorials"
              iconColor="#8B5CF6"
              onPress={() => router.push('/(tabs)/settings/help')}
            />
            <SettingsItem
              icon="file-text-o"
              title="Privacy Policy"
              subtitle="How we collect and use your data"
              iconColor="#0EA5E9"
              onPress={() => router.push('/(tabs)/settings/privacy-policy')}
            />
            <SettingsItem
              icon="gavel"
              title="Terms & Conditions"
              subtitle="Rules and guidelines for using TalkTime"
              iconColor="#F97316"
              onPress={() => router.push('/(tabs)/settings/terms')}
            />
            <SettingsItem
              icon="info-circle"
              title="About"
              subtitle="Version and app information"
              iconColor="#6B7280"
              onPress={() => router.push('/(tabs)/settings/about')}
              isLast
            />
          </View>
        </View>

        {/* Logout Button */}
        <View className="mx-4 mb-8">
          <Pressable
            className="bg-red-500 dark:bg-red-600 rounded-2xl shadow-sm"
            onPress={() => setShowLogoutModal(true)}
          >
            <View className="px-5 py-4 flex-row items-center justify-between">
              <View className="flex-row items-center flex-1">
                <View className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900 items-center justify-center mr-3">
                  <FontAwesome name="sign-out" size={14} color="#EF4444" />
                </View>
                <View className="flex-1">
                  <Text className="text-base font-semibold text-white">Log Out</Text>
                  <Text className="text-sm text-red-100 mt-0.5">End your current session</Text>
                </View>
              </View>
              <FontAwesome name="chevron-right" size={12} color="#FFFFFF" />
            </View>
          </Pressable>
        </View>

        {/* Footer */}
        <View className="mx-4 mt-6 mb-4">
          <View className="bg-white dark:bg-gray-900 rounded-2xl p-4 shadow-sm border border-gray-100 dark:border-gray-800">
            <Text className="text-center text-sm font-medium text-gray-600 dark:text-gray-300 mb-1">Version 1.0.0</Text>
            <Text className="text-center text-xs text-gray-500 dark:text-gray-400">
              Developed and Managed by The One Branding
            </Text>
          </View>
        </View>
      </ScrollView>

      <StatusBar style={Platform.OS === 'ios' ? 'light' : 'auto'} />

      {/* Logout Modal */}
      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <View className="flex-1 justify-center items-center bg-black/60 px-6">
          <View className="w-full max-w-sm bg-white dark:bg-gray-900 p-6 rounded-3xl shadow-2xl border border-gray-100 dark:border-gray-800">
            <View className="items-center mb-4">
              <View className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900 items-center justify-center mb-3">
                <FontAwesome name="sign-out" size={24} color="#EF4444" />
              </View>
              <Text className="text-xl font-bold text-gray-900 dark:text-white mb-2">Log Out</Text>
              <Text className="text-base text-gray-600 dark:text-gray-300 text-center leading-5">
                Are you sure you want to log out of your account?
              </Text>
            </View>
            <View className="flex-row justify-center space-x-6 mt-4">
              <Pressable
                onPress={() => setShowLogoutModal(false)}
                className="flex-1 px-6 py-3 mx-2 rounded-xl bg-gray-100 dark:bg-gray-800"
              >
                <Text className="text-base font-semibold text-gray-800 dark:text-white text-center">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  setShowLogoutModal(false);
                  await handleLogout();
                }}
                className="flex-1 px-6 py-3 mx-2 rounded-xl bg-red-500"
              >
                <Text className="text-base font-bold text-white text-center">Log Out</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default Settings;
