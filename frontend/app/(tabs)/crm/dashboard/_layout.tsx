import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export default function CRMDashboardLayout() {
  const { colorScheme } = useColorScheme();

  return (
    <Stack
      screenOptions={{
        headerTitleAlign: 'left',
        headerShown: true,
        headerStyle: {
          backgroundColor: colorScheme === 'dark' ? '#0f172a' : '#f9fafb',
        },
        headerTintColor: colorScheme === 'dark' ? '#fff' : '#111827',
        headerTitleStyle: {
          fontWeight: '600',
        },
        contentStyle: {
          backgroundColor: colorScheme === 'dark' ? '#020617' : '#f9fafb',
        },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'CRM Dashboard' }} />
      <Stack.Screen name="analysis" options={{ title: 'CRM Analytics' }} />
      <Stack.Screen name="filters" options={{ title: 'CRM Filters' }} />
      <Stack.Screen name="rules" options={{ title: 'CRM Rules' }} />
    </Stack>
  );
}
