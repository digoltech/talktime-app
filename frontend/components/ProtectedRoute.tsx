// components/ProtectedRoute.tsx
import { Redirect } from 'expo-router';

import { FullScreenSkeleton } from '@/components/feedback/FullScreenSkeleton';
import { useAuth } from '@/context/AuthContext';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <FullScreenSkeleton showHeader={false} />;
  }
  if (!isAuthenticated) {
    return <Redirect href="/auth/login" />;
  }
  return <>{children}</>;
};

export default ProtectedRoute;
