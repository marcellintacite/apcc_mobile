import { Pressable, StyleSheet, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';

import { layout, radius, tones, type, type Tone } from '@/lib/design/tokens';
import { useConnectivityStore } from '@/lib/offline/connectivity';
import { useOfflineStore } from '@/lib/offline/store';
import { useAuthStore } from '@/store/auth-store';

interface StatusMeta {
  tone: Tone;
  icon: string;
  message: string;
}

export function OfflineStatusBar() {
  const router = useRouter();
  const pathname = usePathname();
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const isOnline = useConnectivityStore((state) => state.isOnline);
  const isSyncing = useOfflineStore((state) => state.isSyncing);
  const pendingCount = useOfflineStore((state) =>
    state.operations.reduce(
      (count, operation) => count + (operation.status === 'pending' ? 1 : 0),
      0,
    ),
  );
  const failedCount = useOfflineStore((state) =>
    state.operations.reduce(
      (count, operation) => count + (operation.status === 'failed' ? 1 : 0),
      0,
    ),
  );

  if (!isLoggedIn || pathname === '/sync') return null;
  if (isOnline && pendingCount === 0 && failedCount === 0 && !isSyncing) return null;

  const plural = (count: number) => (count > 1 ? 's' : '');
  let meta: StatusMeta;
  if (failedCount > 0) {
    meta = {
      tone: 'error',
      icon: 'alert-circle-outline',
      message: `${failedCount} opération${plural(failedCount)} en échec${
        pendingCount > 0 ? ` · ${pendingCount} en attente` : ''
      }`,
    };
  } else if (isSyncing) {
    meta = {
      tone: 'info',
      icon: 'cloud-sync-outline',
      message: 'Synchronisation en cours…',
    };
  } else if (!isOnline) {
    meta = {
      tone: 'warning',
      icon: 'cloud-off-outline',
      message:
        pendingCount > 0
          ? `Hors ligne · ${pendingCount} opération${plural(pendingCount)} en attente`
          : 'Hors ligne · synchronisation automatique au retour de la connexion',
    };
  } else {
    meta = {
      tone: 'info',
      icon: 'cloud-upload-outline',
      message: `${pendingCount} opération${plural(pendingCount)} en attente de synchronisation`,
    };
  }

  const palette = tones[meta.tone];
  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => router.push('/sync')}
        accessibilityRole="button"
        accessibilityLabel={`${meta.message}. Ouvrir la synchronisation.`}
        style={({ pressed }) => [
          styles.bar,
          { backgroundColor: palette.bg, borderColor: palette.border },
          pressed && styles.pressed,
        ]}
      >
        <MaterialCommunityIcons name={meta.icon as never} size={18} color={palette.fg} />
        <Text style={[styles.message, { color: palette.fg }]} numberOfLines={2}>
          {meta.message}
        </Text>
        <MaterialCommunityIcons name="chevron-right" size={18} color={palette.fg} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: layout.page,
    paddingTop: layout.sm,
    paddingBottom: layout.sm,
  },
  bar: {
    minHeight: 40,
    borderRadius: radius.control,
    borderWidth: 1,
    paddingHorizontal: layout.md,
    paddingVertical: layout.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.sm,
  },
  pressed: {
    opacity: 0.8,
  },
  message: {
    ...type.label,
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
  },
});
