import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { create } from 'zustand';

interface ConnectivityState {
  isOnline: boolean;
  setOnline: (isOnline: boolean) => void;
}

export const useConnectivityStore = create<ConnectivityState>((set) => ({
  isOnline: true,
  setOnline: (isOnline) => set((state) => (state.isOnline === isOnline ? state : { isOnline })),
}));

function isStateOnline(state: NetInfoState): boolean {
  return state.isConnected !== false && state.isInternetReachable !== false;
}

export function getIsOnline(): boolean {
  return useConnectivityStore.getState().isOnline;
}

let configured = false;

export function setupConnectivity(): void {
  if (configured) return;
  configured = true;

  onlineManager.setEventListener((setOnline) => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const nextOnline = isStateOnline(state);
      useConnectivityStore.getState().setOnline(nextOnline);
      setOnline(nextOnline);
    });
    return unsubscribe;
  });

  NetInfo.fetch()
    .then((state) => {
      const nextOnline = isStateOnline(state);
      useConnectivityStore.getState().setOnline(nextOnline);
      onlineManager.setOnline(nextOnline);
    })
    .catch(() => {
      // Keep the default online state when NetInfo cannot be read.
    });
}
