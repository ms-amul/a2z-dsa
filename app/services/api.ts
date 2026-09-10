import type { User, SolvedMap } from '@/app/types';

const API_BASE = '';

export const api = {
  signup: async (username: string, password: string): Promise<{ success: boolean; user?: User; token?: string; error?: string }> => {
    const res = await fetch(`${API_BASE}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    return res.json();
  },

  login: async (username: string, password: string): Promise<{ success: boolean; user?: User; token?: string; error?: string }> => {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    return res.json();
  },

  getSession: async (): Promise<User | null> => {
    const token = localStorage.getItem('token');
    if (!token) return null;

    try {
      const res = await fetch(`${API_BASE}/api/auth/session`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      return data.success ? data.user : null;
    } catch {
      return null;
    }
  },

  logout: async (): Promise<void> => {
    localStorage.removeItem('token');
  },

  getSolvedMap: async (userId: string): Promise<{ solvedMap: SolvedMap, updatedAt: string | null }> => {
    const token = localStorage.getItem('token');
    if (!token) return { solvedMap: {}, updatedAt: null };

    try {
      const res = await fetch(`${API_BASE}/api/progress/${userId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      return data.success ? { solvedMap: data.solvedMap, updatedAt: data.updatedAt } : { solvedMap: {}, updatedAt: null };
    } catch {
      return { solvedMap: {}, updatedAt: null };
    }
  },

  updateSolved: async (userId: string, solvedMap: SolvedMap): Promise<void> => {
    const token = localStorage.getItem('token');
    if (!token) return;

    await fetch(`${API_BASE}/api/progress/${userId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ solvedMap })
    });
  }
};
