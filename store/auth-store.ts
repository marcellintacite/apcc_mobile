import { create } from 'zustand';
import { tokenStorage } from '@/lib/api-client';
import { orgService, type OrgInfo, type InstanceInfo } from '@/services/org.service';
import type { User, Role } from '@/lib/types';

interface AuthState {
  user: User | null;
  org: OrgInfo | null;
  instances: InstanceInfo[];
  accessToken: string | null;
  permissions: string[];
  isLoggedIn: boolean;
  isLoading: boolean;
  currentInstance: (InstanceInfo & { organization: { name: string } }) | null;
  // Actions
  setAuth: (user: User, accessToken: string, refreshToken: string) => Promise<void>;
  setOrgData: (org: OrgInfo, instances: InstanceInfo[]) => void;
  logout: () => Promise<void>;
  setLoading: (v: boolean) => void;
  hasPermission: (key: string) => boolean;
  initialize: () => Promise<boolean>;
}

import { authService } from '@/services/auth.service';
import { useCartStore } from '@/store/cart-store';
import { clearAllCaches } from '@/lib/query-client';

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  org: null,
  instances: [],
  accessToken: null,
  permissions: [],
  isLoggedIn: false,
  isLoading: true,
  currentInstance: null,
  
  setAuth: async (user, accessToken, refreshToken) => {
    // Reset shop and cart selection for the newly logged-in user
    useCartStore.getState().resetSession();
    await clearAllCaches();

    await tokenStorage.setTokens(accessToken, refreshToken);
    const perms = (user.roles || []).flatMap((r: Role) => r.permissions);
    
    // Fetch instance info alongside auth
    try {
      const instRes = await authService.meInstance();
      if (instRes.success) {
        set({ currentInstance: instRes.data });
      }
    } catch (e) {
      console.warn('[AuthStore] Failed to fetch instance details on login', e);
    }

    set({ user, accessToken, permissions: perms, isLoggedIn: true });
  },

  setOrgData: (org, instances) => set({ org, instances }),

  logout: async () => {
    await tokenStorage.clear();
    useCartStore.getState().resetSession();
    await clearAllCaches();
    set({ user: null, org: null, instances: [], accessToken: null, permissions: [], isLoggedIn: false, currentInstance: null });
  },

  setLoading: (v) => set({ isLoading: v }),

  hasPermission: (key) => {
    return get().permissions.includes(key);
  },

  initialize: async () => {
    try {
      const token = await tokenStorage.getAccess();
      if (!token) {
        set({ isLoading: false });
        return false;
      }
      
      // Fetch profile to restore state
      const res = await authService.me();
      if (res.success && res.data) {
        const user = res.data;
        const perms = (user.roles || []).flatMap((r: Role) => r.permissions);
        
        // Restore instance info
        let currentInstance = null;
        try {
          const instRes = await authService.meInstance();
          if (instRes.success) {
            currentInstance = instRes.data;
          }
        } catch (e) {
          console.warn('[AuthStore] Failed to restore instance details', e);
        }

        set({ 
          accessToken: token, 
          isLoggedIn: true, 
          user, 
          permissions: perms,
          currentInstance,
          isLoading: false 
        });
        return true;
      } else {
        throw new Error('Profile fetch failed');
      }
    } catch (error) {
      console.error('[AuthStore] Initialization failed:', error);
      await tokenStorage.clear();
      set({ user: null, accessToken: null, isLoggedIn: false, isLoading: false });
      return false;
    }
  },
}));


