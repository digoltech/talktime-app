import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export default function CampaignsLayout() {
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
      <Stack.Screen name="index" options={{ title: 'Campaigns' }} />
      <Stack.Screen name="AddCampaign" options={{ title: 'New campaign' }} />
      <Stack.Screen name="CampaignProfile" options={{ title: 'Campaign' }} />
    </Stack>
  );
}
