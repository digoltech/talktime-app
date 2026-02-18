// components/ProtectedRoute.tsx
import { Redirect } from 'expo-router';

import { useAuth } from '@/context/AuthContext';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return null;
  }
  if (!isAuthenticated) {
    return <Redirect href="/auth/login" />;
  }
  return <>{children}</>;
};

export default ProtectedRoute;
