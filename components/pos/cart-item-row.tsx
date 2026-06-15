import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, IconButton, useTheme } from 'react-native-paper';
import type { CartItem } from '@/lib/types';

interface Props {
  item: CartItem;
  onIncrease: () => void;
  onDecrease: () => void;
  onRemove: () => void;
}

export function CartItemRow({ item, onIncrease, onDecrease, onRemove }: Props) {
  const theme = useTheme();

  return (
    <View style={[styles.row, { borderBottomColor: theme.colors.surfaceVariant }]}>
      <View style={styles.info}>
        <Text variant="labelLarge" numberOfLines={1} style={{ fontWeight: '600' }}>
          {item.product.name}
        </Text>
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
          ${item.unitPrice.toFixed(2)} / {item.product.unit}
        </Text>
      </View>

      <View style={styles.controls}>
        <IconButton
          icon="minus-circle-outline"
          size={20}
          iconColor={theme.colors.primary}
          onPress={onDecrease}
          style={styles.iconBtn}
        />
        <Text variant="titleSmall" style={styles.qty}>
          {item.quantity}
        </Text>
        <IconButton
          icon="plus-circle-outline"
          size={20}
          iconColor={theme.colors.primary}
          onPress={onIncrease}
          style={styles.iconBtn}
        />
      </View>

      <View style={styles.totalCol}>
        <Text variant="labelLarge" style={{ color: theme.colors.primary, fontWeight: '700' }}>
          ${(item.quantity * item.unitPrice).toFixed(2)}
        </Text>
        <IconButton
          icon="trash-can-outline"
          size={16}
          iconColor={theme.colors.error}
          onPress={onRemove}
          style={styles.trashBtn}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    gap: 4,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
  },
  iconBtn: {
    margin: 0,
  },
  qty: {
    minWidth: 24,
    textAlign: 'center',
    fontWeight: '700',
  },
  totalCol: {
    alignItems: 'flex-end',
    minWidth: 70,
  },
  trashBtn: {
    margin: 0,
  },
});
