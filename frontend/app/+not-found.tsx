import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { View, Text } from 'react-native';

import { useAuth } from '@/context/AuthContext';

const NotFound = () => {
  const router = useRouter();
  const { isAuthenticated, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    // A missing page must not send a logged-in user to the login screen
    if (!isAuthenticated) router.replace('/auth/login');
    else if (router.canGoBack()) router.back();
    else router.replace('/_redirect' as any);
  }, [router, isAuthenticated, loading]);

  return (
    <View style={{ alignItems: 'center', flex: 1, justifyContent: 'center' }}>
      <Text>Page not found. Redirecting...</Text>
    </View>
  );
};

export default NotFound;
