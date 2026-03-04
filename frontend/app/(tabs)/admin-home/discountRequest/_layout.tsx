import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export default function AdminDiscountRequestLayout() {
  const { colorScheme } = useColorScheme();

  return (
    <Stack
      screenOptions={{
        headerTitleAlign: 'left',
        headerShown: false,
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
      <Stack.Screen name="index" options={{ title: 'Discount Requests' }} />
      <Stack.Screen name="AddDiscountRequest" options={{ title: 'Add Discount Request' }} />
      <Stack.Screen name="DiscountRequestProfile" options={{ title: 'Discount Request Profile' }} />
      <Stack.Screen name="EditDiscountRequest" options={{ title: 'Edit Discount Request' }} />
    </Stack>
  );
}
