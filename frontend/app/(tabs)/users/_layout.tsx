import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export const unstable_settings = {
  initialRouteName: 'index',
  tabBarVisible: false,
};

export default function UsersLayout() {
  const { colorScheme } = useColorScheme();

  return (
    <Stack
      screenOptions={{
        contentStyle: {
          backgroundColor: colorScheme === 'dark' ? '#030712' : '#F3F2F8',
        },
        headerShown: false,
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Staff' }} />
      <Stack.Screen name="AddUser" options={{ title: 'Add staff' }} />
      <Stack.Screen name="UserProfile" options={{ title: 'Staff profile' }} />
      <Stack.Screen name="EditUserProfile" options={{ title: 'Edit staff' }} />
      <Stack.Screen name="DeactivatedUsers" options={{ title: 'Removed staff' }} />
    </Stack>
  );
}
