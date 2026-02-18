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
        contentStyle: { backgroundColor: isDark ? '#1F2937' : '#f5f5ff' },
        headerShown: false,
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Discount Request' }} />
      <Stack.Screen name="AddDiscountRequest" options={{ title: 'Add Discount Request' }} />
      <Stack.Screen name="DiscountRequestProfile" options={{ title: 'Discount Request Profile' }} />
      <Stack.Screen name="EditDiscountRequest" options={{ title: 'Edit Discount Request' }} />
    </Stack>
  );
}
