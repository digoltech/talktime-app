import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export const unstable_settings = {
  initialRouteName: 'index',
  tabBarVisible: false,
};

export default function CustomerLayout() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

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
      <Stack.Screen name="index" options={{ title: 'Discount Request' }} />
      <Stack.Screen name="AddDiscountRequest" options={{ title: 'Add Discount Request' }} />
      <Stack.Screen name="DiscountRequestProfile" options={{ title: 'Discount Request Profile' }} />
      <Stack.Screen name="EditDiscountRequest" options={{ title: 'Edit Discount Request' }} />
    </Stack>
  );
}
