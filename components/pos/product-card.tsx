import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import { colors, layout, radius, tones, type } from '@/lib/design/tokens';
import { formatQty, pluralizeUnit } from '@/lib/pos/format';
import { LOW_STOCK_THRESHOLD } from '@/lib/pos/constants';
import { parseQuantity } from '@/lib/pos/money';
import type { PosStockItem } from '@/lib/pos/types';
import { MoneyText } from '@/components/ui/money-text';

interface ProductCardProps {
  product: PosStockItem;
  inCartQuantity: number;
  onPress: () => void;
}

export function ProductCard({ product, inCartQuantity, onPress }: ProductCardProps) {
  const stock = parseQuantity(product.quantity) ?? 0;
  const lowStock = stock > 0 && stock <= LOW_STOCK_THRESHOLD;
  const inCart = inCartQuantity > 0;
  const outOfStock = stock <= 0;

  return (
    <Pressable
      onPress={onPress}
      disabled={outOfStock}
      accessibilityRole="button"
      accessibilityLabel={
        inCart
          ? `Ajouter ${product.name} au panier, ${inCartQuantity} déjà dans le panier`
          : `Ajouter ${product.name} au panier`
      }
      style={({ pressed }) => [
        styles.card,
        inCart && styles.cardActive,
        pressed && styles.pressed,
        outOfStock && styles.disabled,
      ]}
    >
      <View style={styles.top}>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>
        {inCart ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>×{inCartQuantity}</Text>
          </View>
        ) : null}
      </View>

      <Text style={[styles.stock, lowStock && styles.stockLow]} numberOfLines={1}>
        {outOfStock
          ? 'Rupture de stock'
          : `${formatQty(product.quantity)} ${pluralizeUnit(product.unit, stock)}`}
      </Text>

      <View style={styles.bottom}>
        <MoneyText amount={product.price} size="md" tone="brand" style={styles.price} />
        <View style={[styles.add, inCart && styles.addActive]}>
          <MaterialCommunityIcons
            name="plus"
            size={18}
            color={inCart ? colors.onAccent : colors.brand}
          />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minHeight: 128,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: layout.md,
    gap: layout.xs,
    justifyContent: 'space-between',
  },
  cardActive: {
    borderColor: colors.brand,
    backgroundColor: colors.brandTint,
  },
  pressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  disabled: {
    opacity: 0.5,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: layout.xs,
  },
  name: {
    ...type.bodyStrong,
    fontSize: 14,
    lineHeight: 19,
    color: colors.ink,
    flex: 1,
  },
  badge: {
    minWidth: 24,
    height: 22,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeText: {
    ...type.caption,
    color: colors.onAccent,
    fontVariant: ['tabular-nums'],
  },
  stock: {
    ...type.caption,
    color: colors.muted,
  },
  stockLow: {
    color: tones.warning.fg,
  },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: layout.xs,
    marginTop: layout.xs,
  },
  price: {
    flexShrink: 1,
  },
  add: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addActive: {
    backgroundColor: colors.accent,
  },
});
