import { Stack } from 'expo-router';
import { useColorScheme } from 'nativewind';

export default function TemplatesLayout() {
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
      <Stack.Screen name="index" options={{ title: 'Templates' }} />
      <Stack.Screen name="AddTemplate" options={{ title: 'New template' }} />
      <Stack.Screen name="TemplateProfile" options={{ title: 'Template' }} />
    </Stack>
  );
}
