import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export const unstable_settings = {
  headerShown: false,
  initialRouteName: 'index',
};

export default function HomeLayout() {
  const { colorScheme } = useColorScheme();

  return (
    <Stack
      screenOptions={{
        contentStyle: {
          backgroundColor: colorScheme === 'dark' ? '#020617' : '#f9fafb',
        },
        headerShown: true,
        headerStyle: {
          backgroundColor: colorScheme === 'dark' ? '#0f172a' : '#f9fafb',
        },
        headerTintColor: colorScheme === 'dark' ? '#fff' : '#111827',
        headerTitleAlign: 'left',
        headerTitleStyle: {
          fontWeight: '600',
        },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Admin Home' }} />
      <Stack.Screen name="Dashboard" options={{ title: 'Dashboard' }} />
      <Stack.Screen name="Analytics" options={{ headerShown: false, title: 'Reports' }} />
      <Stack.Screen name="NewPhoneInventory" options={{ title: 'New Phone Inventory' }} />
      <Stack.Screen name="OldPhoneInventory" options={{ title: 'Old Phone Inventory' }} />
      <Stack.Screen name="Tasks" options={{ headerShown: false, title: 'Tasks' }} />
      <Stack.Screen name="discountRequest" options={{ headerShown: false }} />
    </Stack>
  );
}
