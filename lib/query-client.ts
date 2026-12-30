import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';

export const QUERY_CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

export const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'apcc-pos-query-cache',
  throttleTime: 1000,
});

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: QUERY_CACHE_MAX_AGE,
      retry: 1,
      networkMode: 'online',
    },
    mutations: {
      retry: 0,
      networkMode: 'always',
    },
  },
});

export const clearAllCaches = async () => {
  queryClient.clear();
  try {
    await asyncStoragePersister.removeClient();
  } catch {
    // Persisted cache may not exist yet.
  }
};
