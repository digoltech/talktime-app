import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export default function CRMDashboardLayout() {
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
      <Stack.Screen name="index" options={{ title: 'Win customers' }} />
      <Stack.Screen name="analysis" options={{ title: 'Lead funnel' }} />
      <Stack.Screen name="filters" options={{ title: 'CRM Filters' }} />
      <Stack.Screen name="rules" options={{ title: 'Lead rules' }} />
    </Stack>
  );
}
