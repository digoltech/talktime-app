import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export const unstable_settings = {
  initialRouteName: 'index',
  tabBarVisible: false,
};

export default function CustomerLayout() {
  const { colorScheme } = useColorScheme();

  return (
    <Stack
      screenOptions={{
        contentStyle: {
          backgroundColor: colorScheme === 'dark' ? '#030712' : '#F3F2F8',
        },
        headerShown: false,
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
      <Stack.Screen name="index" options={{ title: 'Discount Request' }} />
      <Stack.Screen name="AddDiscountRequest" options={{ title: 'Add Discount Request' }} />
      <Stack.Screen name="DiscountRequestProfile" options={{ title: 'Discount Request Profile' }} />
      <Stack.Screen name="EditDiscountRequest" options={{ title: 'Edit Discount Request' }} />
    </Stack>
  );
}
