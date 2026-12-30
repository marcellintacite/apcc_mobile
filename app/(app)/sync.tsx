import { useState } from 'react';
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
import { SummaryRow } from '@/components/ui/summary-row';
import { InfoBanner } from '@/components/ui/info-banner';
import { StickyFooter } from '@/components/ui/sticky-footer';
import { AppButton } from '@/components/ui/buttons';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { colors, layout, radius, tones, type } from '@/lib/design/tokens';
import { formatDateTime } from '@/lib/pos/format';
import {
  discardFailedOperation,
  operationTitle,
  retryFailedOperation,
  syncOfflineQueue,
} from '@/lib/offline/engine';
import { useConnectivityStore } from '@/lib/offline/connectivity';
import { useOfflineStore, type OfflineOperation } from '@/lib/offline/store';

function iconForOperation(operation: OfflineOperation): string {
  switch (operation.kind) {
    case 'openCashSession':
      return 'calendar-plus';
    case 'closeCashSession':
      return 'calendar-check';
    case 'addCashMovement':
      return 'cash-multiple';
    case 'createSale':
      return 'receipt-text-outline';
    case 'createCustomer':
      return 'account-plus-outline';
    case 'recordCustomerPayment':
      return 'cash-refund';
    case 'createPurchaseRequest':
      return 'package-variant-closed';
    case 'cancelPurchaseRequest':
      return 'close-circle-outline';
  }
}

function operationSubtitle(operation: OfflineOperation): string {
  const parts: string[] = [];
  if (operation.summary) parts.push(operation.summary);
  parts.push(formatDateTime(operation.createdAt));
  return parts.join(' · ');
}

export default function SyncScreen() {
  const isOnline = useConnectivityStore((state) => state.isOnline);
  const isSyncing = useOfflineStore((state) => state.isSyncing);
  const operations = useOfflineStore((state) => state.operations);
  const lastSyncAt = useOfflineStore((state) => state.lastSyncAt);
  const lastSyncError = useOfflineStore((state) => state.lastSyncError);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [discardTarget, setDiscardTarget] = useState<OfflineOperation | null>(null);

  const pendingOps = operations.filter((operation) => operation.status === 'pending');
  const failedOps = operations.filter((operation) => operation.status === 'failed');

  const handleSync = () => {
    syncOfflineQueue().catch(() => {});
  };

  const handleRetry = async (id: string) => {
    setBusyId(id);
    try {
      await retryFailedOperation(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDiscard = async () => {
    if (!discardTarget) return;
    const id = discardTarget.id;
    setBusyId(id);
    try {
      await discardFailedOperation(id);
      setDiscardTarget(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <Screen
        scroll
        header={<AppHeader variant="compact" title="Synchronisation" />}
        footer={
          <StickyFooter>
            <AppButton
              label="Synchroniser maintenant"
              icon="cloud-sync-outline"
              loading={isSyncing}
              disabled={!isOnline || pendingOps.length === 0 || failedOps.length > 0}
              onPress={handleSync}
            />
          </StickyFooter>
        }
      >
        <Card style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <View style={styles.statusIcon}>
              <MaterialCommunityIcons
                name={isOnline ? 'wifi' : 'wifi-off'}
                size={20}
                color={colors.brand}
              />
            </View>
            <View style={styles.statusText}>
              <Text style={styles.statusTitle}>File de synchronisation</Text>
              <Text style={styles.caption}>
                {isOnline ? 'Connecté au serveur' : 'Aucune connexion Internet'}
              </Text>
            </View>
            <StatusChip
              label={isOnline ? 'En ligne' : 'Hors ligne'}
              tone={isOnline ? 'success' : 'warning'}
              icon={isOnline ? 'wifi' : 'wifi-off'}
            />
          </View>
          <View style={styles.divider} />
          <SummaryRow label="Opérations en attente" value={String(pendingOps.length)} />
          <SummaryRow label="Opérations en échec" value={String(failedOps.length)} />
          <SummaryRow
            label="Dernière synchronisation"
            value={lastSyncAt ? formatDateTime(lastSyncAt) : 'Jamais'}
          />
        </Card>

        <View style={styles.banners}>
          {isSyncing ? (
            <InfoBanner
              tone="info"
              icon="cloud-sync-outline"
              message="Synchronisation en cours…"
            />
          ) : null}
          {!isOnline ? (
            <InfoBanner
              tone="warning"
              icon="cloud-off-outline"
              message="Vous êtes hors ligne. Les opérations restent enregistrées sur cet appareil et seront envoyées automatiquement dès le retour de la connexion."
            />
          ) : null}
          {lastSyncError && !isSyncing ? (
            <InfoBanner tone="error" message={lastSyncError} />
          ) : null}
          {isOnline && operations.length === 0 && !isSyncing ? (
            <InfoBanner
              tone="success"
              icon="check-circle-outline"
              message="Tout est synchronisé. Aucune opération en attente."
            />
          ) : null}
        </View>

        {pendingOps.length > 0 ? (
          <>
            <SectionHeader
              title="En attente"
              caption={`${pendingOps.length} opération${pendingOps.length > 1 ? 's' : ''} à envoyer`}
            />
            <GroupCard>
              {pendingOps.map((operation, index) => (
                <View key={operation.id}>
                  {index > 0 ? <GroupDivider /> : null}
                  <ListRow
                    leadingIcon={iconForOperation(operation)}
                    title={operationTitle(operation)}
                    subtitle={operationSubtitle(operation)}
                  />
                </View>
              ))}
            </GroupCard>
          </>
        ) : null}

        {failedOps.length > 0 ? (
          <>
            <SectionHeader
              title="Échecs"
              caption="Corrigez ou supprimez ces opérations pour continuer"
            />
            <View style={styles.failedList}>
              {failedOps.map((operation) => (
                <Card key={operation.id} style={styles.failedCard}>
                  <View style={styles.opHeader}>
                    <View style={[styles.opIcon, styles.opIconError]}>
                      <MaterialCommunityIcons
                        name={iconForOperation(operation) as never}
                        size={18}
                        color={tones.error.fg}
                      />
                    </View>
                    <View style={styles.opText}>
                      <Text style={styles.opTitle}>{operationTitle(operation)}</Text>
                      {operation.summary ? (
                        <Text style={styles.caption}>{operation.summary}</Text>
                      ) : null}
                      <Text style={styles.caption}>{formatDateTime(operation.createdAt)}</Text>
                    </View>
                  </View>
                  <InfoBanner
                    tone="error"
                    message={operation.error ?? 'La synchronisation a échoué. Réessayez.'}
                  />
                  <View style={styles.opActions}>
                    <AppButton
                      label="Réessayer"
                      variant="secondary"
                      icon="refresh"
                      loading={busyId === operation.id}
                      disabled={busyId !== null || !isOnline}
                      onPress={() => {
                        void handleRetry(operation.id);
                      }}
                      style={styles.opAction}
                    />
                    <AppButton
                      label="Supprimer"
                      variant="destructive"
                      icon="trash-can-outline"
                      disabled={busyId !== null}
                      onPress={() => setDiscardTarget(operation)}
                      style={styles.opAction}
                    />
                  </View>
                </Card>
              ))}
            </View>
          </>
        ) : null}

        <SectionHeader title="À savoir" />
        <Card style={styles.helpCard}>
          <Text style={styles.helpText}>
            Les ventes, mouvements de caisse, clients, remboursements et demandes de stock sont
            enregistrés hors ligne puis synchronisés automatiquement lorsque vous êtes connecté.
          </Text>
          <Text style={styles.helpText}>
            La réception des envois de la compagnie nécessite une connexion Internet. Une
            opération en échec doit être réessayée ou supprimée avant la déconnexion.
          </Text>
        </Card>
      </Screen>

      <ConfirmDialog
        visible={Boolean(discardTarget)}
        title="Supprimer l’opération ?"
        message={`Cette opération sera définitivement retirée de la file et ne sera pas envoyée au serveur.${
          discardTarget?.summary ? ` (${discardTarget.summary})` : ''
        }`}
        confirmLabel="Supprimer"
        cancelLabel="Annuler"
        tone="destructive"
        loading={Boolean(discardTarget && busyId === discardTarget.id)}
        onConfirm={() => {
          void handleConfirmDiscard();
        }}
        onCancel={() => {
          if (!busyId) setDiscardTarget(null);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  statusCard: {
    gap: layout.xs,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.md,
    marginBottom: layout.xs,
  },
  statusIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: {
    flex: 1,
    gap: 2,
  },
  statusTitle: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  caption: {
    ...type.caption,
    color: colors.muted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  banners: {
    gap: layout.sm,
    marginTop: layout.md,
  },
  failedList: {
    gap: layout.md,
  },
  failedCard: {
    gap: layout.md,
  },
  opHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.md,
  },
  opIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  opIconError: {
    backgroundColor: tones.error.bg,
  },
  opText: {
    flex: 1,
    gap: 2,
  },
  opTitle: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  opActions: {
    flexDirection: 'row',
    gap: layout.sm,
  },
  opAction: {
    flex: 1,
  },
  helpCard: {
    gap: layout.sm,
  },
  helpText: {
    ...type.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
});
