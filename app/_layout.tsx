import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { persistQueryClient } from '@tanstack/react-query-persist-client';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import AsyncStorage from '@react-native-async-storage/async-storage';
import 'react-native-reanimated';

import { apccTheme } from '@/lib/theme';
import { useAuthStore } from '@/store/auth-store';
import { useCartStore } from '@/store/cart-store';
import { orgService } from '@/services/org.service';
import { SyncProvider } from '@/components/SyncProvider';


const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 60 * 24, // 24 hours - more aggressive for offline
      gcTime: 1000 * 60 * 60 * 24 * 7, // 7 days
      retry: 2,
    },
  },
});

const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  throttleTime: 1000,
});

persistQueryClient({
  queryClient,
  persister: asyncStoragePersister,
  maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
});

function AuthGuard() {
  const router = useRouter();
  const segments = useSegments();
  const { isLoggedIn, isLoading, initialize, org, setOrgData } = useAuthStore();
  const selectedShop = useCartStore((s) => s.selectedShop);

  useEffect(() => {
    initialize();
  }, []);

  useEffect(() => {
    if (isLoggedIn && !org) {
      const fetchGlobalData = async () => {
        try {
          const [orgRes, instRes] = await Promise.all([
            orgService.getOrg(),
            orgService.getInstances()
          ]);
          if (orgRes.success && instRes.success) {
            setOrgData(orgRes.data, instRes.data);
          }
        } catch (e) {
          console.error('Failed to fetch global org data', e);
        }
      };
      fetchGlobalData();
    }
  }, [isLoggedIn, org]);

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const isShopSelect = segments[0] === 'shop-select';
    
    const hasShop = selectedShop !== null;

    if (!isLoggedIn && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (isLoggedIn) {
      if (!hasShop && !isShopSelect) {
        router.replace('/shop-select');
      } else if (hasShop && (inAuthGroup || isShopSelect)) {
        router.replace('/(pos)/pos');
      }
    }
  }, [isLoggedIn, isLoading, segments, selectedShop]);

  return null;
}


export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PaperProvider theme={apccTheme}>
        <QueryClientProvider client={queryClient}>
          <AuthGuard />
          <SyncProvider>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(pos)" />
              <Stack.Screen name="shop-select" />
            </Stack>
          </SyncProvider>
          <StatusBar style="auto" />
        </QueryClientProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
