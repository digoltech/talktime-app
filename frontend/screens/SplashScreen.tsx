import { useEffect } from 'react';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { LinearGradient } from 'expo-linear-gradient';
import { View, Image, StyleSheet, ActivityIndicator } from 'react-native';

export default function SplashScreenComponent() {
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
      colors={['#6B46C1', '#6B46C1']}
      start={{ x: 0.1, y: 0.1 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      <View style={styles.content}>
        <Image source={require('../assets/images/dark-logo.png')} style={styles.logo} />
        <ActivityIndicator size="large" color="#ffffff" style={styles.spinner} />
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
  },
  logo: {
    height: 360,
    marginBottom: 30,
    resizeMode: 'contain',
    width: 360,
  },
  spinner: {
    marginTop: 8,
  },
});
