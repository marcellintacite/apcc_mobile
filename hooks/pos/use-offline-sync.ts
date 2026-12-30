import { useEffect } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { getIsOnline, useConnectivityStore } from '@/lib/offline/connectivity';
import { syncOfflineQueue } from '@/lib/offline/engine';
import { useOfflineStore } from '@/lib/offline/store';
import { useAuthStore } from '@/store/auth-store';

export function useOfflineSync() {
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isOnline = useConnectivityStore((state) => state.isOnline);
  const pendingCount = useOfflineStore((state) =>
    state.operations.reduce(
      (count, operation) => count + (operation.status === 'pending' ? 1 : 0),
      0,
    ),
  );

  useEffect(() => {
    if (!isLoggedIn || isLoading || !isOnline || pendingCount === 0) return;
    if (useOfflineStore.getState().isSyncing) return;
    const timer = setTimeout(() => {
      syncOfflineQueue().catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [isLoggedIn, isLoading, isOnline, pendingCount]);

  useEffect(() => {
    const handleChange = (state: AppStateStatus) => {
      if (state !== 'active') return;
      if (!useAuthStore.getState().isLoggedIn) return;
      if (!getIsOnline()) return;
      if (useOfflineStore.getState().isSyncing) return;
      if (!useOfflineStore.getState().operations.some((operation) => operation.status === 'pending')) {
        return;
      }
      syncOfflineQueue().catch(() => {});
    };
    const subscription = AppState.addEventListener('change', handleChange);
    return () => subscription.remove();
  }, []);
}
