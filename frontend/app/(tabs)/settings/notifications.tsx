import { useState, useEffect, useRef } from 'react';
import { View, Text, Switch, ScrollView, AppState, Linking, Alert } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import Constants from 'expo-constants';
import { CommonHeader } from '@/components/common/CommonHeader';

export default function NotificationsScreen() {
  const [systemPermission, setSystemPermission] = useState(false);
  const [appPromo, setAppPromo] = useState(true);
  const [appEmail, setAppEmail] = useState(false);
  const appState = useRef(AppState.currentState);

  // Check real system permissions
  const checkPermissions = async () => {
    if (Constants.appOwnership === 'expo') {
      setSystemPermission(false);
      return;
    }

    const Notifications = await import('expo-notifications');
    const { status } = await Notifications.getPermissionsAsync();
    setSystemPermission(status === 'granted');
  };

  useEffect(() => {
    checkPermissions();

    // Re-check when user comes back from Settings app
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        checkPermissions();
      }
      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, []);

  const handleSystemToggle = () => {
    Alert.alert('System Settings', 'To change notification permissions, you must go to your device settings.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Open Settings', onPress: () => Linking.openSettings() },
    ]);
  };

  const ToggleItem = ({ title, desc, value, onValueChange, icon, color }: any) => (
    <View className="flex-row items-center justify-between py-4 border-b border-gray-100 dark:border-gray-800 last:border-0">
      <View className="flex-row items-center flex-1 pr-4">
        <View
          className={`w-10 h-10 rounded-full bg-${color}-100 dark:bg-${color}-900/20 items-center justify-center mr-3`}
        >
          <FontAwesome name={icon} size={18} color={value ? '#10B981' : '#9CA3AF'} />
        </View>
        <View className="flex-1">
          <Text className="text-base font-semibold text-gray-900 dark:text-white">{title}</Text>
          <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-4">{desc}</Text>
        </View>
      </View>
      <Switch
        trackColor={{ false: '#767577', true: '#8B5CF6' }}
        thumbColor={'#fff'}
        onValueChange={onValueChange}
        value={value}
      />
    </View>
  );

  return (
    <ScrollView className="flex-1 bg-gray-50 dark:bg-gray-950 px-6">
      {/* <CommonHeader title="Notifications" description="Manage alerts and sounds" showBackButton /> */}
      <View className="bg-white dark:bg-gray-900 rounded-2xl px-5 py-2 shadow-sm border border-gray-100 dark:border-gray-800 mb-6">
        <ToggleItem
          title="Allow Notifications"
          desc="System-wide permission"
          value={systemPermission}
          onValueChange={handleSystemToggle} // Cannot toggle programmatically, must open settings
          icon="bell"
          color="purple"
        />
      </View>

      <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-3 px-1 uppercase">App Preferences</Text>
      <View className="bg-white dark:bg-gray-900 rounded-2xl px-5 py-2 shadow-sm border border-gray-100 dark:border-gray-800">
        <ToggleItem
          title="Promotional Emails"
          desc="Receive updates about new inventory"
          value={appPromo}
          onValueChange={setAppPromo}
          icon="tag"
          color="blue"
        />
        <ToggleItem
          title="Order Updates"
          desc="Get notified when order status changes"
          value={appEmail}
          onValueChange={setAppEmail}
          icon="shopping-cart"
          color="green"
        />
      </View>
    </ScrollView>
  );
}
