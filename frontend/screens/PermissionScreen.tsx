import { useState } from 'react';
import * as Location from 'expo-location';
import * as MediaLibrary from 'expo-media-library';
import { useCameraPermissions } from 'expo-camera';
import { View, Text, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';

import { set, remove } from '@/lib/storage';

interface PermissionScreenProps {
  onPermissionsGranted?: () => void;
}

export default function PermissionScreenComponent({ onPermissionsGranted }: PermissionScreenProps) {
  const [checking, setChecking] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  const requestAllPermissions = async () => {
    setChecking(true);

    try {
      const camResult = await requestCameraPermission();
      const locResult = await Location.requestForegroundPermissionsAsync();
      const mediaResult = await MediaLibrary.getPermissionsAsync(true);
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
      <View className="flex-1 items-center justify-center bg-white dark:bg-primary px-6">
        <ActivityIndicator size="large" color="#8b5cf6" />
        <Text className="text-gray-600 dark:text-gray-300 mt-4 text-base">Requesting permissions...</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 justify-center bg-white dark:bg-primary px-6">
      <View className="items-center mb-10">
        <Text className="text-4xl font-bold text-center text-gray-900 dark:text-white">Welcome to Talktime</Text>
        <Text className="text-center text-gray-600 dark:text-gray-300 mt-4 leading-6 text-base">
          To provide you the best experience, we need your permission for the following:
        </Text>
      </View>

      <View className="bg-gray-100 dark:bg-gray-800 p-5 rounded-lg mb-10 space-y-3">
        <Text className="text-gray-800 dark:text-white text-base">📷 Camera – Take photos and videos</Text>
        <Text className="text-gray-800 dark:text-white text-base">📍 Location – Tag your content</Text>
        <Text className="text-gray-800 dark:text-white text-base">🗂️ Storage – Save your media</Text>
      </View>

      <TouchableOpacity
        onPress={requestAllPermissions}
        className="bg-blue-600 px-6 py-3 rounded-xl shadow-md active:opacity-80"
      >
        <Text className="text-white text-lg text-center font-semibold">Grant Permissions</Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => {
          Alert.alert('Permissions Denied', 'You can manually enable permissions in your device settings.', [
            { text: 'OK' },
          ]);
        }}
        className="mt-6"
      >
        <Text className="text-gray-500 dark:text-gray-300 text-sm text-center underline">
          I’ll do it later from settings
        </Text>
      </TouchableOpacity>

      <Text className="text-center text-xs text-gray-400 dark:text-gray-400 mt-8">
        We respect your privacy. These permissions are only used to enhance your experience.
      </Text>
    </View>
  );
}
