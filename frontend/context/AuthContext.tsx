import { jwtDecode } from 'jwt-decode';
import React, { createContext, useContext, useState, useEffect } from 'react';

import type { JwtPayload, AuthContextType } from '@/types/auth.types';

import api from '@/api/api';
import { set, get, remove } from '@/lib/storage';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const withTimeout = async <T,>(promise: Promise<T>, timeoutMs: number): Promise<T> => {
    const timeout = new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error('Request timed out')), timeoutMs);
    });

    return Promise.race([promise, timeout]);
  };

  const isTokenExpired = (token: string): boolean => {
    try {
      const decoded = jwtDecode<JwtPayload>(token);
      const currentTime = Date.now() / 1000;
      return decoded.exp < currentTime;
    } catch (error) {
      console.error('Error decoding token:', error);
      return true;
    }
  };

  const refreshTokenApi = async (refreshToken: string): Promise<string | null> => {
    try {
      if (!refreshToken) throw new Error('No refresh token available');

      const response = await withTimeout(api.post('/auth/refresh-token', { refreshToken }), 10000);
      const { accessToken: newAccessToken } = response.data;

      if (newAccessToken) {
        await set('accessToken', newAccessToken);
        setAccessToken(newAccessToken);
        console.log('✅ Access token refreshed successfully');
        return newAccessToken;
      }
      return null;
    } catch (error) {
      console.error('❌ Error refreshing token:', error);
      return null;
    }
  };

  useEffect(() => {
    let isMounted = true;

    const loadAuthData = async () => {
      try {
        const [storedAccessToken, storedRefreshToken, storedUserId, storedRole, storedStoreId] =
          await withTimeout(
            Promise.all([get('accessToken'), get('refreshToken'), get('userId'), get('role'), get('storeId')]),
            8000,
          ).catch(() => [null, null, null, null, null]);

        if (!isMounted) return;

        setAccessToken(storedAccessToken ?? null);
        setRefreshToken(storedRefreshToken ?? null);
        setUserId(storedUserId ?? null);
        setRole(storedRole ?? null);
        setStoreId(storedStoreId ?? null);

        if (storedAccessToken && isTokenExpired(storedAccessToken)) {
          const newAccessToken = await refreshTokenApi(refreshToken || storedRefreshToken || '');
          if (newAccessToken) {
            const decoded = jwtDecode<JwtPayload>(newAccessToken);
            setUserId(decoded.userId);
            setRole(decoded.role);
            await Promise.all([set('userId', decoded.userId), set('role', decoded.role)]);
          } else {
            console.warn('❌ Failed to refresh access token, logging out');
            await logout();
          }
        } else if (storedAccessToken) {
          console.log('✅ Hydrated from secure store:', {
            storedAccessToken,
            storedRefreshToken,
            storedRole,
            storedUserId,
            storedStoreId,
          });
        }
      } catch (error) {
        console.error('❌ Error loading auth data:', error);
        await logout();
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadAuthData();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (accessToken: string, refreshToken: string, userId: string, role: string, storeId: string) => {
    await set('accessToken', accessToken);
    await set('refreshToken', refreshToken);
    await set('userId', userId);
    await set('role', role);
    await set('storeId', storeId);
    setAccessToken(accessToken);
    setRefreshToken(refreshToken);
    setUserId(userId);
    setRole(role);
    setStoreId(storeId);
    console.log('✅ User logged in:', { accessToken, refreshToken, role, userId, storeId });
  };

  const logout = async () => {
    await remove('accessToken');
    await remove('refreshToken');
    await remove('userId');
    await remove('role');
    await remove('storeId');
    setAccessToken(null);
    setRefreshToken(null);
    setUserId(null);
    setRole(null);
    setStoreId(null);
    console.log('🚪 User logged out');
  };

  const isAuthenticated = !!accessToken;

  return (
    <AuthContext.Provider
      value={{ accessToken, isAuthenticated, loading, login, logout, refreshToken, role, userId, storeId }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
