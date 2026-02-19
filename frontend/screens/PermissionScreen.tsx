import { useState } from 'react';
import * as Location from 'expo-location';
import { useColorScheme } from 'nativewind';
import * as MediaLibrary from 'expo-media-library';
import { useCameraPermissions } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { View, Text, TouchableOpacity, Alert, ActivityIndicator, ScrollView } from 'react-native';

import { set, remove } from '@/lib/storage';

interface PermissionScreenProps {
  onPermissionsGranted?: () => void;
}

export default function PermissionScreenComponent({ onPermissionsGranted }: PermissionScreenProps) {
  const [checking, setChecking] = useState(false);
  const [, requestCameraPermission] = useCameraPermissions();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const requestAllPermissions = async () => {
    setChecking(true);

    try {
      const camResult = await requestCameraPermission();
      const locResult = await Location.requestForegroundPermissionsAsync();
      const mediaResult = await MediaLibrary.requestPermissionsAsync(true);
      const allGranted =
        camResult.status === 'granted' && locResult.status === 'granted' && mediaResult.status === 'granted';

      if (allGranted) {
        await set('permissions_granted', 'true');
        onPermissionsGranted?.();
      } else {
        Alert.alert(
          'Permissions Required',
          'Please grant Camera, Location, and Storage access to continue using the app.',
          [
            { onPress: requestAllPermissions, text: 'Retry' },
            { style: 'cancel', text: 'Cancel' },
          ],
        );
        await remove('permissions_granted');
        setChecking(false);
      }
    } catch (error) {
      console.error('Error requesting permissions:', error);
      Alert.alert('Error', 'Failed to request permissions. Please try again.');
      setChecking(false);
    }
  };

  if (checking) {
    return (
      <LinearGradient colors={isDark ? ['#12002B', '#2D0A4F'] : ['#FAF7FF', '#F2E8FF']} style={{ flex: 1 }}>
        <SafeAreaView className="flex-1 items-center justify-center px-6">
          <View className="bg-white/90 dark:bg-white/10 px-6 py-5 rounded-2xl items-center w-full max-w-sm">
            <ActivityIndicator size="large" color={isDark ? '#D7C0FF' : '#6D00D9'} />
            <Text className="text-gray-700 dark:text-gray-200 mt-4 text-base font-medium">
              Requesting permissions...
            </Text>
          </View>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={isDark ? ['#12002B', '#2D0A4F'] : ['#FAF7FF', '#F2E8FF']} style={{ flex: 1 }}>
      <SafeAreaView className="flex-1">
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 20 }}
          showsVerticalScrollIndicator={false}
        >
          <View className="bg-white/90 dark:bg-white/10 rounded-3xl p-6 border border-white/40 dark:border-white/15">
            <View className="items-center mb-6">
              <View className="h-16 w-16 items-center justify-center rounded-2xl bg-violet-100 dark:bg-violet-800/50 mb-4">
                <Text className="text-3xl">🔒</Text>
              </View>
              <Text className="text-3xl font-bold text-center text-gray-900 dark:text-white">Permission Setup</Text>
              <Text className="text-center text-gray-600 dark:text-gray-200 mt-3 leading-6 text-base">
                Allow required access so Talktime can capture media, attach location, and save files reliably.
              </Text>
            </View>

            <View className="bg-violet-50 dark:bg-violet-900/30 p-4 rounded-2xl mb-6 space-y-3">
              <Text className="text-gray-800 dark:text-gray-100 text-base">
                📷 Camera: Capture product photos and videos
              </Text>
              <Text className="text-gray-800 dark:text-gray-100 text-base">
                📍 Location: Add location tags when needed
              </Text>
              <Text className="text-gray-800 dark:text-gray-100 text-base">🗂️ Storage: Read and save media files</Text>
            </View>

            <TouchableOpacity
              onPress={requestAllPermissions}
              className="bg-violet-700 dark:bg-violet-500 px-6 py-4 rounded-2xl active:opacity-85"
            >
              <Text className="text-white text-lg text-center font-semibold">Continue and Grant Access</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                Alert.alert('Permissions Denied', 'You can manually enable permissions in your device settings.', [
                  { text: 'OK' },
                ]);
              }}
              className="mt-5"
            >
              <Text className="text-gray-500 dark:text-gray-300 text-sm text-center underline">
                I&apos;ll do it later from settings
              </Text>
            </TouchableOpacity>

            <Text className="text-center text-xs text-gray-500 dark:text-gray-300 mt-6">
              Your data stays private. These permissions are used only for core app features.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
