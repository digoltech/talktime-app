import { Stack } from 'expo-router';

export default function CampaignsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="AddCampaign" />
      <Stack.Screen name="CampaignProfile" />
    </Stack>
  );
}
