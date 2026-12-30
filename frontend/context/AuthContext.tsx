import { jwtDecode } from 'jwt-decode';
import React, { createContext, useContext, useState, useEffect } from 'react';

import type { JwtPayload, AuthContextType } from '@/types/auth.types';

import api from '@/services/auth.service';
import { set, get, remove } from '@/lib/storage';
import { clearAppImageCache } from '@/components/ui/AppImage';

import { useEventCallback } from '../hooks/useEventCallback';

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

  const logout = async () => {
    await Promise.all([
      remove('accessToken'),
      remove('refreshToken'),
      remove('userId'),
      remove('role'),
      remove('storeId'),
    ]);
    clearAppImageCache();
    setAccessToken(null);
    setRefreshToken(null);
    setUserId(null);
    setRole(null);
    setStoreId(null);
  };
  const refreshTokenApi = async (refreshToken: string): Promise<string | null> => {
    try {
      if (!refreshToken) throw new Error('No refresh token available');

      const response = await withTimeout(api.refreshToken(refreshToken), 10000);
      const { accessToken: newAccessToken, refreshToken: rotatedRefreshToken } = response.data;

      if (newAccessToken) {
        const updates = [set('accessToken', newAccessToken)];
        setAccessToken(newAccessToken);
        if (rotatedRefreshToken) {
          updates.push(set('refreshToken', rotatedRefreshToken));
          setRefreshToken(rotatedRefreshToken);
        }
        await Promise.all(updates);
        return newAccessToken;
      }
      return null;
    } catch (error) {
      console.error('❌ Error refreshing token:', error);
      return null;
    }
  };

  const refreshTokenApiEvent = useEventCallback((...args: Parameters<typeof refreshTokenApi>) =>
    refreshTokenApi(...args),
  );
  useEffect(() => {
    let isMounted = true;

    const loadAuthData = async () => {
      try {
        const [storedAccessToken, storedRefreshToken, storedUserId, storedRole, storedStoreId] = await withTimeout(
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
          const newAccessToken = await refreshTokenApiEvent(storedRefreshToken || '');
          if (newAccessToken) {
            const decoded = jwtDecode<JwtPayload>(newAccessToken);
            setUserId(decoded.userId);
            setRole(decoded.role);
            await Promise.all([set('userId', decoded.userId), set('role', decoded.role)]);
          } else {
            console.warn('❌ Failed to refresh access token, logging out');
            await logout();
          }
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
  }, [refreshTokenApiEvent]);

  const login = async (accessToken: string, refreshToken: string, userId: string, role: string, storeId: string) => {
    await Promise.all([
      set('accessToken', accessToken),
      set('refreshToken', refreshToken),
      set('userId', userId),
      set('role', role),
      set('storeId', storeId),
    ]);
    setAccessToken(accessToken);
    setRefreshToken(refreshToken);
    setUserId(userId);
    setRole(role);
    setStoreId(storeId);
  };

  const isAuthenticated = !!accessToken;

  return (
    <AuthContext.Provider
      value={{ accessToken, isAuthenticated, loading, login, logout, refreshToken, role, storeId, userId }}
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
