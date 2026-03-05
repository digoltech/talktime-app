import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

export const registerForPushToken = async (): Promise<string | null> => {
  if (Constants.appOwnership === 'expo') {
    if (__DEV__) {
      console.log('Skipping push token registration in Expo Go. Use a development build for remote push.');
    }
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') return null;

  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ||
      (Constants as any)?.easConfig?.projectId;

    const tokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    return tokenData?.data || null;
  } catch (error) {
    if (__DEV__) {
      console.log('Push token registration failed:', error);
    }
    return null;
  }
};

export const getNotificationPlatform = () => Platform.OS;
