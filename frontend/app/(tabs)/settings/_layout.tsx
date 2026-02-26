import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { useTheme } from '@react-navigation/native';
import { StyleProp } from 'react-native';

export default function SettingsLayout() {
  const { colorScheme } = useColorScheme();
  const theme = useTheme();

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
      <Stack.Screen name="index" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="edit-profile" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="privacy" />
      <Stack.Screen name="storage" />
      <Stack.Screen name="help" />
      <Stack.Screen name="about" />
      <Stack.Screen name="privacy-policy" />
      <Stack.Screen name="terms" />
    </Stack>
  );
}
