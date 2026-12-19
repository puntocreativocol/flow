import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AuthUser, ThemeMode, ViewMode } from '../types';
import { api } from '../services/api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  can: (perm: string) => boolean;
  updatePreferences: (prefs: { view_preference?: ViewMode; theme_preference?: ThemeMode }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const applyTheme = useCallback((theme: ThemeMode) => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, []);

  useEffect(() => {
    api
      .get<{ user: AuthUser }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        applyTheme(res.user.theme_preference);
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, [applyTheme]);

  const login = async (email: string, password: string) => {
    const res = await api.post<{ user: AuthUser }>('/api/auth/login', { email, password });
    setUser(res.user);
    applyTheme(res.user.theme_preference);
  };

  const logout = async () => {
    await api.post('/api/auth/logout').catch(() => {});
    setUser(null);
    applyTheme('light');
  };

  const can = useCallback(
    (perm: string) => {
      if (!user) return false;
      return user.is_admin || user.permissions.includes(perm);
    },
    [user],
  );

  const updatePreferences = async (prefs: { view_preference?: ViewMode; theme_preference?: ThemeMode }) => {
    const res = await api.patch<{ user: AuthUser }>('/api/auth/preferences', prefs);
    setUser(res.user);
    applyTheme(res.user.theme_preference);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, can, updatePreferences }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
