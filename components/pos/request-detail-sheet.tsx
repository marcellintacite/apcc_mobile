import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { StatusChip } from '@/components/ui/status-chip';
import { InfoBanner } from '@/components/ui/info-banner';
import { AppButton } from '@/components/ui/buttons';
import { colors, layout, type } from '@/lib/design/tokens';
import { formatDateShort, formatQty, shortRef } from '@/lib/pos/format';
import { getErrorMessage } from '@/lib/pos/errors';
import { REQUEST_STATUS } from '@/lib/pos/labels';
import type { PurchaseRequest } from '@/lib/pos/types';
import { useCancelPurchaseRequest } from '@/hooks/pos/mutations';

interface RequestDetailSheetProps {
  visible: boolean;
  request: PurchaseRequest | null;
  onDismiss: () => void;
  onCancelled?: () => void;
}

export function RequestDetailSheet({
  visible,
  request,
  onDismiss,
  onCancelled,
}: RequestDetailSheetProps) {
  const cancelRequest = useCancelPurchaseRequest();
  const [confirming, setConfirming] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!visible) {
      setConfirming(false);
      setFormError('');
    }
  }, [visible]);

  if (!request) return null;

  const status = REQUEST_STATUS[request.status];
  const canCancel = request.status === 'PENDING';

  const handleConfirmCancel = () => {
    setFormError('');
    cancelRequest.mutate(request.id, {
      onSuccess: () => {
        setConfirming(false);
        onDismiss();
        onCancelled?.();
      },
      onError: (error) => {
        setConfirming(false);
        setFormError(getErrorMessage(error));
      },
    });
  };

  return (
    <BottomSheet
      visible={visible}
      onDismiss={onDismiss}
      title={`Demande #${shortRef(request.id)}`}
      subtitle={`Envoyée le ${formatDateShort(request.createdAt)}`}
      scroll
      maxHeightRatio={0.8}
      footer={
        canCancel ? (
          confirming ? (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmTitle}>Annuler la demande ?</Text>
              <Text style={styles.confirmBody}>
                La demande sera annulée et ne sera plus traitée par la compagnie.
              </Text>
              <View style={styles.confirmActions}>
                <AppButton
                  label="Retour"
                  variant="secondary"
                  onPress={() => setConfirming(false)}
                  style={styles.confirmButton}
                />
                <AppButton
                  label="Annuler la demande"
                  variant="destructive"
                  loading={cancelRequest.isPending}
                  onPress={handleConfirmCancel}
                  style={styles.confirmButton}
                />
              </View>
            </View>
          ) : (
            <AppButton
              label="Annuler la demande"
              variant="destructive"
              icon="close-circle-outline"
              onPress={() => setConfirming(true)}
            />
          )
        ) : undefined
      }
    >
      <View style={styles.container}>
        <View style={styles.statusRow}>
          <StatusChip label={status.label} tone={status.tone} />
        </View>

        <View>
          {request.items.map((item, index) => (
            <View key={item.id}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <View style={styles.item}>
                <Text style={styles.itemName}>{item.name}</Text>
                <View style={styles.qtyRow}>
                  <View style={styles.qtyCol}>
                    <Text style={styles.qtyLabel}>Demandé</Text>
                    <Text style={styles.qtyValue}>
                      {formatQty(item.requestedQuantity)} {item.unit}
                    </Text>
                  </View>
                  <View style={styles.qtyCol}>
                    <Text style={styles.qtyLabel}>Servi</Text>
                    <Text style={styles.qtyValue}>
                      {formatQty(item.fulfilledQuantity)} {item.unit}
                    </Text>
                  </View>
                  <View style={styles.qtyCol}>
                    <Text style={styles.qtyLabel}>Restant</Text>
                    <Text style={styles.qtyValueStrong}>
                      {formatQty(item.remainingQuantity)} {item.unit}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ))}
        </View>

        {request.notes ? (
          <View style={styles.notes}>
            <Text style={styles.qtyLabel}>Note</Text>
            <Text style={styles.notesText}>{request.notes}</Text>
          </View>
        ) : null}

        {formError ? <InfoBanner tone="error" message={formError} /> : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: layout.md,
    paddingBottom: layout.sm,
  },
  statusRow: {
    flexDirection: 'row',
  },
  item: {
    gap: layout.xs,
    paddingVertical: layout.md,
  },
  itemName: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  qtyRow: {
    flexDirection: 'row',
    gap: layout.md,
  },
  qtyCol: {
    flex: 1,
    gap: 2,
  },
  qtyLabel: {
    ...type.caption,
    color: colors.muted,
  },
  qtyValue: {
    ...type.body,
    color: colors.ink,
  },
  qtyValueStrong: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  notes: {
    gap: 4,
    paddingTop: layout.xs,
  },
  notesText: {
    ...type.body,
    color: colors.ink,
  },
  confirmBox: {
    gap: layout.sm,
  },
  confirmTitle: {
    ...type.sectionTitle,
    color: colors.ink,
  },
  confirmBody: {
    ...type.body,
    color: colors.muted,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: layout.sm,
    marginTop: layout.xs,
  },
  confirmButton: {
    flex: 1,
  },
});
