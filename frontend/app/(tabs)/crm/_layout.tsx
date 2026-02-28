import { Redirect, Stack } from 'expo-router';

import { useAuth } from '@/context/AuthContext';

export default function CRMLayout() {
  const { role } = useAuth();
  const allowed = role === 'ADMIN' || role === 'STORE_MANAGER' || role === 'EMPLOYEE';

  if (!allowed) return <Redirect href="/(tabs)/sales" />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index"  />
      <Stack.Screen name="dashboard" />
      <Stack.Screen name="leads" />
      <Stack.Screen name="followups" />
      <Stack.Screen name="campaigns" />
      <Stack.Screen name="templates" />
      <Stack.Screen name="activities" />
      <Stack.Screen name="notifications" />
    </Stack>
  );
}
