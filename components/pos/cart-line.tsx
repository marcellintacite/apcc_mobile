import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import { colors, layout, radius, tones, type } from '@/lib/design/tokens';
import { formatMoney } from '@/lib/pos/format';
import { multiplyAmount } from '@/lib/pos/money';
import type { CartLine as CartLineModel } from '@/store/cart-store';
import { MoneyText } from '@/components/ui/money-text';

interface CartLineProps {
  line: CartLineModel;
  onPressQuantity: () => void;
  onRemove: () => void;
}

export function CartLine({ line, onPressQuantity, onRemove }: CartLineProps) {
  const lineTotal = multiplyAmount(line.unitPrice, line.quantity);
  const overridden = line.unitPrice !== line.listPrice;

  return (
    <View style={styles.row}>
      <Pressable
        onPress={onPressQuantity}
        accessibilityRole="button"
        accessibilityLabel={`Modifier le prix de ${line.name}`}
        style={styles.text}
      >
        <Text style={styles.name} numberOfLines={2}>
          {line.name}
        </Text>
        <View style={styles.priceRow}>
          <Text
            style={[styles.caption, overridden && styles.captionOverride]}
            numberOfLines={1}
          >
            {formatMoney(line.unitPrice)} / {line.unit}
          </Text>
          <MaterialCommunityIcons name="pencil-outline" size={12} color={colors.muted} />
        </View>
        {overridden ? (
          <Text style={styles.captionOverride} numberOfLines={1}>
            Prix modifié · catalogue {formatMoney(line.listPrice)}
          </Text>
        ) : null}
      </Pressable>

      <Pressable
        onPress={onPressQuantity}
        accessibilityRole="button"
        accessibilityLabel={`Modifier la quantité de ${line.name} : ${line.quantity}`}
        style={({ pressed }) => [styles.qtyButton, pressed && styles.qtyPressed]}
      >
        <Text style={styles.qtyText}>× {line.quantity}</Text>
        <MaterialCommunityIcons name="chevron-down" size={16} color={colors.brand} />
      </Pressable>

      <MoneyText amount={lineTotal} style={styles.total} />

      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={`Supprimer ${line.name}`}
        hitSlop={8}
        style={styles.remove}
      >
        <MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.sm,
    paddingVertical: layout.md,
    paddingHorizontal: layout.xs,
    minHeight: layout.touchTarget + 16,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  name: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  caption: {
    ...type.caption,
    color: colors.muted,
  },
  captionOverride: {
    ...type.caption,
    color: tones.warning.fg,
  },
  qtyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 36,
    paddingHorizontal: layout.sm,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  qtyPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  qtyText: {
    ...type.label,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  total: {
    minWidth: 72,
    textAlign: 'right',
  },
  remove: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
