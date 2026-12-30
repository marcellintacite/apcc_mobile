import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import * as SplashScreen from 'expo-splash-screen';
import 'react-native-reanimated';

import { colors } from '@/lib/design/tokens';
import { apccTheme } from '@/lib/theme';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { useOfflineSync } from '@/hooks/pos/use-offline-sync';
import { setupConnectivity } from '@/lib/offline/connectivity';
import { useAuthStore } from '@/store/auth-store';
import {
  QUERY_CACHE_MAX_AGE,
  asyncStoragePersister,
  queryClient,
} from '@/lib/query-client';

SplashScreen.preventAutoHideAsync().catch(() => {});
setupConnectivity();

function OfflineSyncWatcher() {
  useOfflineSync();
  return null;
}

function AuthGuard() {
  const router = useRouter();
  const segments = useSegments();
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const isLoading = useAuthStore((s) => s.isLoading);
  const initialize = useAuthStore((s) => s.initialize);

  useEffect(() => {
    initialize();
  }, [initialize]);

  useEffect(() => {
    if (isLoading) return;
    const inAuthGroup = segments[0] === '(auth)';
    if (!isLoggedIn && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (isLoggedIn && inAuthGroup) {
      router.replace('/(app)/(tabs)/sell');
    }
  }, [isLoggedIn, isLoading, segments, router]);

  return null;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <PaperProvider theme={apccTheme}>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister: asyncStoragePersister,
            maxAge: QUERY_CACHE_MAX_AGE,
          }}
        >
          <AuthGuard />
          <OfflineSyncWatcher />
          <ErrorBoundary>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(app)" />
            </Stack>
          </ErrorBoundary>
          <StatusBar style="dark" />
        </PersistQueryClientProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
