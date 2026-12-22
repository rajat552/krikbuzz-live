'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiClient, type AuthUser } from './api-client';

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  ready: boolean;
  setSession: (token: string, user: AuthUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

const STORAGE_KEY = 'krikbuzz_session_v1';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      try {
        const raw = sessionStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { token?: string; user?: AuthUser };
          if (parsed.token && parsed.user) {
            setToken(parsed.token);
            setUser(parsed.user);
            // Verify token is still valid on the server
            try {
              const meRes = await apiClient.me(parsed.token);
              if (active) {
                setUser(meRes.user);
              }
            } catch {
              if (active) {
                setToken(null);
                setUser(null);
                sessionStorage.removeItem(STORAGE_KEY);
              }
            }
          }
        }
      } catch {
        // Ignore corrupted sessionStorage
      } finally {
        if (active) setReady(true);
      }
    };
    void hydrate();

    const handleUnauthorized = () => {
      if (!active) return;
      setToken(null);
      setUser(null);
      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore
      }
    };
    window.addEventListener('krikbuzz:unauthorized', handleUnauthorized);

    return () => {
      active = false;
      window.removeEventListener('krikbuzz:unauthorized', handleUnauthorized);
    };
  }, []);

  const setSession = (nextToken: string, nextUser: AuthUser) => {
    setToken(nextToken);
    setUser(nextUser);
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ token: nextToken, user: nextUser })
      );
    } catch {
      // Ignore storage quota errors
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  return (
    <AuthContext.Provider value={{ token, user, ready, setSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
