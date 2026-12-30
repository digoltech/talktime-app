import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export default function LeadsLayout() {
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
      <Stack.Screen name="index" options={{ title: 'Leads' }} />
      <Stack.Screen name="AddLead" options={{ title: 'New lead' }} />
      <Stack.Screen name="LeadProfile" options={{ title: 'Lead profile' }} />
    </Stack>
  );
}
