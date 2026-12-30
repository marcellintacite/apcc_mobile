import { useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';

import { Screen } from '@/components/ui/screen';
import { AppHeader } from '@/components/ui/app-header';
import { Card } from '@/components/ui/card';
import { GroupCard, GroupDivider } from '@/components/ui/group-card';
import { ListRow } from '@/components/ui/list-row';
import { SectionHeader } from '@/components/ui/section-header';
import { StatusChip } from '@/components/ui/status-chip';
import { InfoBanner } from '@/components/ui/info-banner';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { colors, layout, radius, type } from '@/lib/design/tokens';
import { formatDateTime, formatMoney } from '@/lib/pos/format';
import { getErrorMessage } from '@/lib/pos/errors';
import { useConnectivityStore } from '@/lib/offline/connectivity';
import { useOfflineStore } from '@/lib/offline/store';
import { useCurrentCashSession, usePosContext } from '@/hooks/pos/queries';
import { useAuthStore } from '@/store/auth-store';

function initialsOf(name: string | null | undefined): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

export default function SettingsScreen() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const context = usePosContext();
  const current = useCurrentCashSession();
  const isOnline = useConnectivityStore((state) => state.isOnline);
  const operations = useOfflineStore((state) => state.operations);
  const lastSyncAt = useOfflineStore((state) => state.lastSyncAt);

  const [confirmLogout, setConfirmLogout] = useState(false);
  const [pendingSyncDialog, setPendingSyncDialog] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const pendingCount = operations.filter((operation) => operation.status === 'pending').length;
  const failedCount = operations.filter((operation) => operation.status === 'failed').length;
  const syncSubtitle = !isOnline
    ? pendingCount > 0
      ? `Hors ligne · ${pendingCount} opération${pendingCount > 1 ? 's' : ''} en attente`
      : 'Hors ligne · synchronisation automatique'
    : failedCount > 0
      ? `${failedCount} opération${failedCount > 1 ? 's' : ''} en échec`
      : pendingCount > 0
        ? `${pendingCount} opération${pendingCount > 1 ? 's' : ''} en attente`
        : lastSyncAt
          ? `À jour · ${formatDateTime(lastSyncAt)}`
          : 'À jour';

  const session = current.data?.session ?? null;
  const daySubtitle = current.isLoading
    ? 'Chargement…'
    : current.isError
      ? 'Ouvrir la journée'
      : session
        ? `Ouverte · caisse théorique ${formatMoney(session.expectedCash)}`
        : 'Clôturée';

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setConfirmLogout(false);
    } finally {
      setLoggingOut(false);
    }
  };

  const renderShopCard = () => {
    if (context.isLoading) {
      return (
        <Card style={styles.shopCard}>
          <Skeleton width="60%" height={16} />
          <Skeleton width="80%" height={12} />
          <Skeleton width="45%" height={12} />
        </Card>
      );
    }
    if (context.isError || !context.data) {
      return (
        <InfoBanner
          tone="error"
          message={getErrorMessage(
            context.error,
            'Impossible de charger les informations du dépôt.',
          )}
          actionLabel="Réessayer"
          onAction={() => context.refetch()}
        />
      );
    }
    const shop = context.data.shop;
    const active = shop.status === 'ACTIVE';
    return (
      <Card style={styles.shopCard}>
        <View style={styles.shopHeader}>
          <View style={styles.shopIcon}>
            <MaterialCommunityIcons
              name="storefront-outline"
              size={20}
              color={colors.brand}
            />
          </View>
          <View style={styles.shopText}>
            <Text style={styles.shopName}>{shop.name}</Text>
            <Text style={styles.caption}>Dépôt affecté</Text>
          </View>
          <StatusChip label={active ? 'Actif' : 'Inactif'} tone={active ? 'success' : 'neutral'} />
        </View>
        {shop.address || shop.phone ? <View style={styles.divider} /> : null}
        {shop.address ? (
          <View style={styles.infoRow}>
            <MaterialCommunityIcons name="map-marker-outline" size={16} color={colors.muted} />
            <Text style={styles.infoText}>{shop.address}</Text>
          </View>
        ) : null}
        {shop.phone ? (
          <View style={styles.infoRow}>
            <MaterialCommunityIcons name="phone-outline" size={16} color={colors.muted} />
            <Text style={styles.infoText}>{shop.phone}</Text>
          </View>
        ) : null}
      </Card>
    );
  };

  return (
    <>
      <Screen scroll header={<AppHeader title="Réglages" />}>
        <Card style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initialsOf(user?.fullName)}</Text>
          </View>
          <View style={styles.profileText}>
            <Text style={styles.profileName}>{user?.fullName ?? 'Vendeur'}</Text>
            {user?.email ? <Text style={styles.caption}>{user.email}</Text> : null}
          </View>
        </Card>

        <View style={styles.shopWrap}>{renderShopCard()}</View>

        <SectionHeader title="Activité" />
        <GroupCard>
          <ListRow
            leadingIcon="cash-register"
            title="Journée & caisse"
            subtitle={daySubtitle}
            showChevron
            onPress={() => router.push('/day')}
          />
          <GroupDivider />
          <ListRow
            leadingIcon="receipt-text-clock-outline"
            title="Historique des ventes"
            subtitle="Consulter les ventes enregistrées"
            showChevron
            onPress={() => router.push('/sales')}
          />
          <GroupDivider />
          <ListRow
            leadingIcon="cloud-sync-outline"
            title="Synchronisation"
            subtitle={syncSubtitle}
            showChevron
            onPress={() => router.push('/sync')}
          />
        </GroupCard>

        <SectionHeader title="Compte" />
        <GroupCard>
          <ListRow
            leadingIcon="logout"
            title="Se déconnecter"
            destructive
            onPress={() => {
              if (operations.length > 0) {
                setPendingSyncDialog(true);
                return;
              }
              setConfirmLogout(true);
            }}
          />
        </GroupCard>

        <Text style={styles.version}>APCC Vendeur · version 1.0.0</Text>
      </Screen>

      <ConfirmDialog
        visible={confirmLogout}
        title="Se déconnecter ?"
        message="Vous devrez vous reconnecter pour accéder au dépôt."
        confirmLabel="Se déconnecter"
        tone="destructive"
        loading={loggingOut}
        onConfirm={handleLogout}
        onCancel={() => setConfirmLogout(false)}
      />

      <ConfirmDialog
        visible={pendingSyncDialog}
        title="Synchronisation requise"
        message="Des opérations enregistrées hors ligne n’ont pas encore été synchronisées. Synchronisez-les ou supprimez-les avant de vous déconnecter."
        confirmLabel="Voir la synchronisation"
        cancelLabel="Fermer"
        onConfirm={() => {
          setPendingSyncDialog(false);
          router.push('/sync');
        }}
        onCancel={() => setPendingSyncDialog(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...type.sectionTitle,
    fontSize: 20,
    lineHeight: 26,
    color: colors.ink,
  },
  profileText: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    ...type.bodyStrong,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
  },
  caption: {
    ...type.caption,
    color: colors.muted,
  },
  shopWrap: {
    marginTop: layout.md,
  },
  shopCard: {
    gap: layout.sm,
  },
  shopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.md,
  },
  shopIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopText: {
    flex: 1,
    gap: 2,
  },
  shopName: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.sm,
  },
  infoText: {
    ...type.body,
    color: colors.ink,
    flex: 1,
  },
  version: {
    ...type.caption,
    color: colors.muted,
    textAlign: 'center',
    marginTop: layout['2xl'],
  },
});
