import { useFonts } from 'expo-font';
import { View, Text } from 'react-native';
import { useColorScheme } from 'nativewind';
import { Stack, useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';
import * as SplashScreen from 'expo-splash-screen';
import { useState, useEffect, useCallback } from 'react';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';

import { get } from '@/lib/storage';
import SplashScreenComponent from '@/screens/SplashScreen';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import PermissionScreenComponent from '@/screens/PermissionScreen';

import '../global.css';

export const unstable_settings = {
  initialRouteName: 'auth/login',
};

export { ErrorBoundary } from 'expo-router';

const toastConfig = {
  error: ({ text1, text2 }: { text1?: string; text2?: string }) => (
    <View
      style={{
        backgroundColor: '#EF4444',
        borderRadius: 8,
        marginBottom: 20,
        marginHorizontal: 16,
        padding: 20,
        width: '80%',
      }}
    >
      <Text style={{ color: '#fff', fontSize: 16, fontWeight: 'bold' }}>{text1 || ''}</Text>
      {text2 && <Text style={{ color: '#fff', fontSize: 14 }}>{text2}</Text>}
    </View>
  ),
  info: ({ text1, text2 }: { text1?: string; text2?: string }) => (
    <View
      style={{
        backgroundColor: '#3B82F6',
        borderRadius: 8,
        marginBottom: 20,
        marginHorizontal: 16,
        padding: 16,
        width: '80%',
      }}
    >
      <Text style={{ color: '#fff', fontSize: 16, fontWeight: 'bold' }}>{text1 || ''}</Text>
      {text2 && <Text style={{ color: '#fff', fontSize: 14 }}>{text2}</Text>}
    </View>
  ),
  success: ({ text1, text2 }: { text1?: string; text2?: string }) => (
    <View
      style={{
        backgroundColor: '#10B981',
        borderRadius: 8,
        marginBottom: 20,
        marginHorizontal: 16,
        padding: 16,
        width: '80%',
      }}
    >
      <Text style={{ color: '#fff', fontSize: 16, fontWeight: 'bold' }}>{text1 || ''}</Text>
      {text2 && <Text style={{ color: '#fff', fontSize: 14 }}>{text2}</Text>}
    </View>
  ),
};

export default function RootLayout() {
  const [fontsLoaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...FontAwesome.font,
  });

  useEffect(() => {
    SplashScreen.preventAutoHideAsync();
  }, []);

  if (error) throw error;

  return (
    <AuthProvider>
      <RootLayoutNav fontsLoaded={fontsLoaded} />
    </AuthProvider>
  );
}

function RootLayoutNav({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { colorScheme } = useColorScheme();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const router = useRouter();
  const [showPermissionScreen, setShowPermissionScreen] = useState(false);

  useEffect(() => {
    const checkPermissionsAndNavigate = async () => {
      const granted = await get('permissions_granted');

      if (granted !== 'true') {
        setShowPermissionScreen(true);
        return;
      }

      if (!authLoading && !isAuthenticated) {
        router.replace('/auth/login');
      }

      // --- UPDATED NAVIGATION LOGIC ---
      if (isAuthenticated) {
        const role = await get('role');

        // Point to specific files inside the single (tabs) folder
        if (role === 'ADMIN') {
          router.replace('/(tabs)/admin-home');
        } else if (role === 'EMPLOYEE') {
          router.replace('/(tabs)/employee-home');
        } else if (role === 'STORE_MANAGER') {
          router.replace('/(tabs)/manager-home');
        } else {
          router.replace('/auth/login');
        }
      }
    };

    if (fontsLoaded && !authLoading) {
      checkPermissionsAndNavigate();
    }
  }, [fontsLoaded, authLoading, isAuthenticated]);

  const onLayoutRootView = useCallback(async () => {
    if (!authLoading && fontsLoaded) {
      await SplashScreen.hideAsync();
    }
  }, [authLoading, fontsLoaded]);

  if (authLoading || !fontsLoaded) return <SplashScreenComponent />;

  if (showPermissionScreen)
    return <PermissionScreenComponent onPermissionsGranted={() => setShowPermissionScreen(false)} />;

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <View style={{ flex: 1 }} onLayout={onLayoutRootView}>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

          <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
          <Stack.Screen name="auth/login" options={{ headerShown: false }} />
          <Stack.Screen name="auth/signup" options={{ gestureEnabled: false, headerShown: false }} />
          <Stack.Screen name="auth/verify-signup-otp" options={{ gestureEnabled: false, headerShown: false }} />
          <Stack.Screen name="auth/signup-success" options={{ gestureEnabled: false, headerShown: false }} />
          <Stack.Screen name="auth/forgot-password" options={{ gestureEnabled: false, headerShown: false }} />
          <Stack.Screen
            name="auth/verify-forgot-password-otp"
            options={{ gestureEnabled: false, headerShown: false }}
          />
          <Stack.Screen name="auth/reset-new-password" options={{ gestureEnabled: false, headerShown: false }} />
        </Stack>
      </View>
      <Toast visibilityTime={1600} swipeable={true} keyboardOffset={10} config={toastConfig} />
    </ThemeProvider>
  );
}
