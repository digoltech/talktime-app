import { useEffect } from 'react';
import { useFonts } from 'expo-font';
import { useColorScheme } from 'nativewind';
import * as SplashScreen from 'expo-splash-screen';
import { LinearGradient } from 'expo-linear-gradient';
import { View, Image, Text, StyleSheet, ActivityIndicator } from 'react-native';

export default function SplashScreenComponent() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [fontsLoaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    SplashScreen.preventAutoHideAsync();

    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  return (
    <LinearGradient
      colors={isDark ? ['#12002B', '#2D0A4F', '#4A1782'] : ['#F7F2FF', '#ECE2FF', '#DCC8FF']}
      start={{ x: 0.1, y: 0.1 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      <View style={styles.content}>
        <View
          style={[styles.logoWrap, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.7)' }]}
        >
          <Image
            source={isDark ? require('../assets/images/dark-logo.png') : require('../assets/images/light-logo.png')}
            style={styles.logo}
          />
        </View>
        <Text style={[styles.title, { color: isDark ? '#F8F5FF' : '#2D0A4F' }]}>Talktime</Text>
        <Text style={[styles.subtitle, { color: isDark ? '#C9B8E8' : '#5B3A8A' }]}>Preparing your workspace...</Text>
        <ActivityIndicator size="large" color={isDark ? '#D7C0FF' : '#6D00D9'} style={styles.spinner} />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  logo: {
    height: 170,
    resizeMode: 'contain',
    width: 170,
  },
  logoWrap: {
    alignItems: 'center',
    borderRadius: 28,
    marginBottom: 18,
    padding: 16,
  },
  spinner: {
    marginTop: 18,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: '500',
    marginTop: 8,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
});
