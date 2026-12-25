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
        contentStyle: { backgroundColor: isDark ? '#030712' : '#F3F2F8' },
        headerShown: false,
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Customers' }} />
      <Stack.Screen name="AddCustomer" options={{ title: 'Add Customer' }} />
      <Stack.Screen name="CustomerProfile" options={{ title: 'Customer Profile' }} />
      <Stack.Screen name="EditCustomer" options={{ title: 'Edit Customer' }} />
    </Stack>
  );
}
