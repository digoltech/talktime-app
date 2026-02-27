import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export default function LeadsLayout() {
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
      <Stack.Screen name="index" options={{ title: 'Leads' }} />
      <Stack.Screen name="AddLead" options={{ title: 'Add Lead' }} />
      <Stack.Screen name="LeadProfile" options={{ title: 'Lead Profile' }} />
    </Stack>
  );
}
