'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { User, SolvedMap } from '@/app/types';
import { api } from '@/app/services/api';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  solvedMap: SolvedMap;
  lastActive: string | null;
  login: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signup: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  toggleSolved: (itemId: string) => Promise<void>;
  solvedCount: number;
  totalCount: number;
  progress: number;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [solvedMap, setSolvedMap] = useState<SolvedMap>({});
  const [lastActive, setLastActive] = useState<string | null>(null);

  useEffect(() => {
    // Check session on mount
    api.getSession().then(async (sessionUser) => {
      if (sessionUser) {
        setUser(sessionUser);
        const { solvedMap, updatedAt } = await api.getSolvedMap(sessionUser.id);
        setSolvedMap(solvedMap);
        setLastActive(updatedAt);
      }
      setIsLoading(false);
    });
  }, []);

  const login = async (username: string, password: string) => {
    const result = await api.login(username, password);
    if (result.success && result.user && result.token) {
      localStorage.setItem('token', result.token);
      setUser(result.user);
      const { solvedMap, updatedAt } = await api.getSolvedMap(result.user.id);
      setSolvedMap(solvedMap);
      setLastActive(updatedAt);
      return { success: true };
    }
    return { success: false, error: result.error };
  };

  const signup = async (username: string, password: string) => {
    const result = await api.signup(username, password);
    if (result.success && result.user && result.token) {
      localStorage.setItem('token', result.token);
      setUser(result.user);
      setSolvedMap({});
      setLastActive(null);
      return { success: true };
    }
    return { success: false, error: result.error };
  };

  const logout = async () => {
    await api.logout();
    setUser(null);
    setSolvedMap({});
    setLastActive(null);
  };

  const toggleSolved = async (itemId: string) => {
    if (!user) return;
    
    const newMap = { ...solvedMap, [itemId]: !solvedMap[itemId] };
    setSolvedMap(newMap);
    
    // Save to backend
    await api.updateSolved(user.id, newMap);
  };

  const solvedCount = Object.values(solvedMap).filter(Boolean).length;
  const totalCount = 450; // Approximate total topics in Striver's A2Z DSA Sheet
  const progress = totalCount > 0 ? (solvedCount / totalCount) * 100 : 0;

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: !!user,
      isLoading,
      solvedMap,
      lastActive,
      login,
      signup,
      logout,
      toggleSolved,
      solvedCount,
      totalCount,
      progress
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
