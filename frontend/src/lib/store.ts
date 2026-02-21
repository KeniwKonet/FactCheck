import { create } from 'zustand';
import type { FactCheckResult, AdminUser } from './api';

// Safe localStorage helper for SSR
function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try { return localStorage.getItem('fc_admin_token'); } catch { return null; }
}

interface AppState {
  // Current check result
  currentResult: FactCheckResult | null;
  setResult: (result: FactCheckResult | null) => void;

  // Admin auth
  adminUser: AdminUser | null;
  adminToken: string | null;
  initAuth: () => void; // Call on mount to hydrate from localStorage
  setAdmin: (user: AdminUser | null, token: string | null) => void;
  logout: () => void;

  // UI state
  isLoading: boolean;
  setLoading: (loading: boolean) => void;
  error: string | null;
  setError: (error: string | null) => void;
}

export const useStore = create<AppState>((set) => ({
  currentResult: null,
  setResult: (result) => set({ currentResult: result }),

  adminUser: null,
  adminToken: null,
  initAuth: () => {
    const token = getStoredToken();
    if (token) set({ adminToken: token });
  },
  setAdmin: (user, token) => {
    if (typeof window !== 'undefined' && token) {
      try { localStorage.setItem('fc_admin_token', token); } catch {}
    }
    set({ adminUser: user, adminToken: token });
  },
  logout: () => {
    if (typeof window !== 'undefined') {
      try { localStorage.removeItem('fc_admin_token'); } catch {}
    }
    set({ adminUser: null, adminToken: null });
  },

  isLoading: false,
  setLoading: (loading) => set({ isLoading: loading }),
  error: null,
  setError: (error) => set({ error }),
}));
