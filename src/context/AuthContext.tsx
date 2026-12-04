import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest, registerSessionExpiredHandler } from '../services/api';
import { executeRecaptcha } from '../services/recaptcha';
import type { AuthResponse, AuthUser } from '../types/auth';
import { AuthContext, type AuthContextValue } from './useAuth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const hydrateSession = useCallback(async (): Promise<AuthUser | null> => {
    try {
      // apiRequest automatically attempts /api/auth/refresh once if access token expired
      const data = await apiRequest<AuthResponse>('/api/auth/me', {
        method: 'GET',
      });
      setUser(data.user);
      return data.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest<AuthResponse>('/api/auth/me', { method: 'GET' })
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return registerSessionExpiredHandler(() => {
      setUser(null);
    });
  }, []);

  const login = useCallback(
    async (email: string, password: string, acceptedTerms: boolean): Promise<AuthUser> => {
      const recaptchaToken = await executeRecaptcha('login');
      const data = await apiRequest<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: { email, password, acceptedTerms, recaptchaToken },
        skipAutoRefresh: true,
      });
      setUser(data.user);
      return data.user;
    },
    [],
  );

  const register = useCallback(
    async (
      username: string,
      email: string,
      password: string,
      acceptedTerms: boolean,
    ): Promise<AuthUser> => {
      const recaptchaToken = await executeRecaptcha('register');
      const data = await apiRequest<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: { username, email, password, acceptedTerms, recaptchaToken },
        skipAutoRefresh: true,
      });
      setUser(data.user);
      return data.user;
    },
    [],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await apiRequest<{ ok: boolean }>('/api/auth/logout', {
        method: 'POST',
        skipAutoRefresh: true,
      });
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'admin',
      isLoading,
      login,
      register,
      logout,
      refreshSession: hydrateSession,
    }),
    [user, isLoading, login, register, logout, hydrateSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
