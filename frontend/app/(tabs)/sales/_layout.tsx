import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export const unstable_settings = {
  initialRouteName: 'index',
  tabBarVisible: false,
};

export default function StoreLayout() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: isDark ? '#1F2937' : '#f5f5ff' },
        headerShown: false,
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Active Sales' }} />
      <Stack.Screen name="add" options={{ title: 'Add Sales' }} />
      <Stack.Screen name="leads" options={{ title: 'Leads' }} />
      <Stack.Screen name="followups" options={{ title: 'Follow-ups' }} />
      <Stack.Screen name="campaigns" options={{ title: 'Campaigns' }} />
      <Stack.Screen name="templates" options={{ title: 'Templates' }} />
      <Stack.Screen name="activities" options={{ title: 'Activities' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Stack.Screen name="SaleProfile" options={{ title: 'Sales Profile' }} />
      <Stack.Screen name="EditSale" options={{ title: 'Edit Sales' }} />
    </Stack>
  );
}
