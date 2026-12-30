import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export const unstable_settings = {
  initialRouteName: 'index',
  tabBarVisible: false,
};

export default function StoreLayout() {
  const { colorScheme } = useColorScheme();

  return (
    <Stack
      screenOptions={{
        contentStyle: {
          backgroundColor: colorScheme === 'dark' ? '#030712' : '#F3F2F8',
        },
        headerShown: false,
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Stores' }} />
      <Stack.Screen name="AddStore" options={{ title: 'New store' }} />
      <Stack.Screen name="EditStoreProfile" options={{ title: 'Edit store' }} />
      <Stack.Screen name="StoreProfile" options={{ title: 'Store' }} />
      <Stack.Screen name="WhatsAppConfig" options={{ title: 'WhatsApp' }} />
      <Stack.Screen name="DeactivatedStores" options={{ title: 'Closed stores' }} />
      <Stack.Screen name="StoreUsers" options={{ title: 'Staff' }} />
    </Stack>
  );
}
