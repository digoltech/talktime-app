import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export const unstable_settings = {
  headerShown: false,
  initialRouteName: 'index',
};

export default function OldPhoneLayout() {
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
      <Stack.Screen name="index" options={{ title: 'Active Old Phones' }} />
      <Stack.Screen name="AddOldPhone" options={{ title: 'Add Old Phone' }} />
      <Stack.Screen name="EditOldPhone" options={{ title: 'Edit Old Phone' }} />
      <Stack.Screen name="OldPhoneProfile" options={{ title: 'Old Phone Profile' }} />
    </Stack>
  );
}
