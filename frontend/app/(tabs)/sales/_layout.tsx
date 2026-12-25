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
        headerShown: true,
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="analysis" options={{ title: 'Sales CRM Analytics' }} />
      <Stack.Screen name="add" options={{ headerShown: false, title: 'Add Sales' }} />
      <Stack.Screen name="leads" options={{ headerShown: false }} />
      <Stack.Screen name="followups" options={{ headerShown: false }} />
      <Stack.Screen name="campaigns" options={{ headerShown: false }} />
      <Stack.Screen name="templates" options={{ headerShown: false }} />
      <Stack.Screen name="activities" options={{ headerShown: false }} />
      <Stack.Screen name="notifications" options={{ headerShown: false }} />
      <Stack.Screen name="customers" options={{ headerShown: false }} />
      <Stack.Screen name="discountRequest" options={{ headerShown: false }} />
      <Stack.Screen name="SaleProfile" options={{ headerShown: false }} />
      <Stack.Screen name="EditSale" options={{ headerShown: false }} />
    </Stack>
  );
}
