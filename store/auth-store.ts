import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { ApiError, tokenStorage } from '@/lib/api-client';
import { useOfflineStore } from '@/lib/offline/store';
import { clearAllCaches } from '@/lib/query-client';
import { authService } from '@/services/auth.service';
import { useCartStore } from '@/store/cart-store';
import type { User, Role } from '@/lib/types';

const CACHED_USER_KEY = 'apcc_cached_user';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  permissions: string[];
  isLoggedIn: boolean;
  isLoading: boolean;
  setAuth: (user: User, accessToken: string, refreshToken: string) => Promise<void>;
  logout: () => Promise<void>;
  setLoading: (v: boolean) => void;
  hasPermission: (key: string) => boolean;
  initialize: () => Promise<boolean>;
}

function collectPermissions(user: User): string[] {
  return (user.roles || []).flatMap((role: Role) => role.permissions ?? []);
}

async function readCachedUser(): Promise<User | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHED_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

async function writeCachedUser(user: User): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(user));
  } catch {
    // Cache is best-effort; the live session still works.
  }
}

async function removeCachedUser(): Promise<void> {
  try {
    await AsyncStorage.removeItem(CACHED_USER_KEY);
  } catch {
    // Nothing to remove.
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  permissions: [],
  isLoggedIn: false,
  isLoading: true,

  setAuth: async (user, accessToken, refreshToken) => {
    useCartStore.getState().resetSession();
    useOfflineStore.getState().reset();
    await clearAllCaches();
    await tokenStorage.setTokens(accessToken, refreshToken);
    await writeCachedUser(user);
    set({ user, accessToken, permissions: collectPermissions(user), isLoggedIn: true });
  },

  logout: async () => {
    try {
      await authService.logout();
    } catch {
      // Token may already be expired — local cleanup still applies.
    }
    try {
      await tokenStorage.clear();
    } catch {
      // Secure storage unavailable (e.g. web preview) — session state is still cleared.
    }
    await removeCachedUser();
    useCartStore.getState().resetSession();
    useOfflineStore.getState().reset();
    await clearAllCaches();
    set({ user: null, accessToken: null, permissions: [], isLoggedIn: false });
  },

  setLoading: (isLoading) => set({ isLoading }),

  hasPermission: (key) => get().permissions.includes(key),

  initialize: async () => {
    try {
      const token = await tokenStorage.getAccess();
      if (!token) {
        await removeCachedUser();
        set({ isLoading: false });
        return false;
      }
      const cachedUser = await readCachedUser();
      try {
        const res = await authService.me();
        if (res.success && res.data) {
          await writeCachedUser(res.data);
          set({
            accessToken: token,
            isLoggedIn: true,
            user: res.data,
            permissions: collectPermissions(res.data),
            isLoading: false,
          });
          return true;
        }
        throw new Error('Profile fetch failed');
      } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          throw error;
        }
        if (cachedUser) {
          set({
            accessToken: token,
            isLoggedIn: true,
            user: cachedUser,
            permissions: collectPermissions(cachedUser),
            isLoading: false,
          });
          return true;
        }
        throw error;
      }
    } catch {
      try {
        await tokenStorage.clear();
      } catch {
        // Secure storage unavailable — session state is still cleared.
      }
      await removeCachedUser();
      set({ user: null, accessToken: null, permissions: [], isLoggedIn: false, isLoading: false });
      return false;
    }
  },
}));
