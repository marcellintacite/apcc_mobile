import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { MoneyText } from '@/components/ui/money-text';
import { AppButton } from '@/components/ui/buttons';
import { CartLine } from '@/components/pos/cart-line';
import { QuantitySheet } from '@/components/pos/quantity-sheet';
import { colors, layout, type } from '@/lib/design/tokens';
import { selectCartTotal, useCartStore } from '@/store/cart-store';

interface CartSheetProps {
  visible: boolean;
  onDismiss: () => void;
  onCheckout: () => void;
}

export function CartSheet({ visible, onDismiss, onCheckout }: CartSheetProps) {
  const lines = useCartStore((state) => state.lines);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const setUnitPrice = useCartStore((state) => state.setUnitPrice);
  const removeItem = useCartStore((state) => state.removeItem);
  const clear = useCartStore((state) => state.clear);
  const total = useCartStore(selectCartTotal);

  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!visible) {
      setEditingProductId(null);
      setConfirmClear(false);
    }
  }, [visible]);

  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const editingLine = editingProductId
    ? (lines.find((line) => line.productId === editingProductId) ?? null)
    : null;

  const handleCheckout = () => {
    onDismiss();
    onCheckout();
  };

  const handleClear = () => {
    clear();
    setConfirmClear(false);
    onDismiss();
  };

  return (
    <BottomSheet
      visible={visible}
      onDismiss={onDismiss}
      title={editingLine ? editingLine.name : 'Panier'}
      subtitle={
        editingLine
          ? undefined
          : count > 0
            ? `${count} article${count > 1 ? 's' : ''}`
            : undefined
      }
      scroll
      footer={
        editingLine ? undefined : confirmClear ? (
          <View style={styles.confirmBox}>
            <Text style={styles.confirmTitle}>Vider le panier ?</Text>
            <Text style={styles.confirmBody}>Tous les articles seront retirés du panier.</Text>
            <View style={styles.confirmActions}>
              <AppButton
                label="Annuler"
                variant="secondary"
                onPress={() => setConfirmClear(false)}
                style={styles.confirmButton}
              />
              <AppButton
                label="Vider"
                variant="destructive"
                onPress={handleClear}
                style={styles.confirmButton}
              />
            </View>
          </View>
        ) : (
          <View style={styles.footer}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <MoneyText amount={total} size="lg" />
            </View>
            <AppButton
              label="Encaisser"
              icon="cash-register"
              disabled={lines.length === 0}
              onPress={handleCheckout}
            />
            <AppButton
              label="Vider le panier"
              variant="secondary"
              icon="trash-can-outline"
              disabled={lines.length === 0}
              onPress={() => setConfirmClear(true)}
            />
          </View>
        )
      }
    >
      {editingLine ? (
        <QuantitySheet
          productName={editingLine.name}
          unit={editingLine.unit}
          listPrice={editingLine.listPrice}
          initialUnitPrice={editingLine.unitPrice}
          stockQuantity={editingLine.stockQuantity}
          initialQuantity={editingLine.quantity}
          onApply={(quantity, unitPrice) => {
            setQuantity(editingLine.productId, quantity);
            setUnitPrice(editingLine.productId, unitPrice);
            setEditingProductId(null);
          }}
          onRemove={() => {
            removeItem(editingLine.productId);
            setEditingProductId(null);
          }}
          onCancel={() => setEditingProductId(null)}
        />
      ) : lines.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Votre panier est vide.</Text>
        </View>
      ) : (
        <View>
          {lines.map((line, index) => (
            <View key={line.productId}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <CartLine
                line={line}
                onPressQuantity={() => setEditingProductId(line.productId)}
                onRemove={() => removeItem(line.productId)}
              />
            </View>
          ))}
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  footer: {
    gap: layout.sm,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: layout.xs,
  },
  totalLabel: {
    ...type.sectionTitle,
    color: colors.ink,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  empty: {
    paddingVertical: layout['2xl'],
    alignItems: 'center',
  },
  emptyText: {
    ...type.body,
    color: colors.muted,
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
