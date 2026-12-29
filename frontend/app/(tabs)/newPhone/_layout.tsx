import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export const unstable_settings = {
  headerShown: false,
  initialRouteName: 'index',
};

export default function NewPhoneLayout() {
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
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Stock' }} />
      <Stack.Screen name="AddNewPhone" options={{ headerShown: false, title: 'Add New Phone' }} />
      <Stack.Screen name="EditNewPhone" options={{ headerShown: false, title: 'Edit New Phone' }} />
      <Stack.Screen name="NewPhoneProfile" options={{ headerShown: false, title: 'New Phone Profile' }} />
    </Stack>
  );
}
