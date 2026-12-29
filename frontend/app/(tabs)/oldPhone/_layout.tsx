import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export const unstable_settings = {
  headerShown: false,
  initialRouteName: 'index',
};

export default function OldPhoneLayout() {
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
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Old phones' }} />
      <Stack.Screen name="AddOldPhone" options={{ headerShown: false, title: 'Buy old phone' }} />
      <Stack.Screen name="EditOldPhone" options={{ headerShown: false, title: 'Edit Old Phone' }} />
      <Stack.Screen name="OldPhoneProfile" options={{ headerShown: false, title: 'Old Phone Profile' }} />
    </Stack>
  );
}
