import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Text, useTheme, Surface } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { Product } from '@/lib/types';

interface Props {
  product: Product & { availableQty?: number };
  onPress: (product: Product) => void;
}

function getAvailableQty(product: Props['product']): number {
  if (product.availableQty !== undefined) return product.availableQty;
  if (!product.stock || product.stock.length === 0) return 0;
  return Math.max(0, product.stock[0].quantity - product.stock[0].reserved);
}

export function ProductCard({ product, onPress }: Props) {
  const theme = useTheme();
  const available = getAvailableQty(product);
  const outOfStock = available === 0;
  const lowStock = !outOfStock && available <= 10;

  const stockColor = outOfStock ? '#D32F2F' : lowStock ? '#EF6C00' : '#2E7D32';
  const stockBg = outOfStock ? '#FFEBEE' : lowStock ? '#FFF3E0' : '#E8F5E9';

  return (
    <Surface
      style={[
        styles.container,
        {
          backgroundColor: '#FFF',
          opacity: outOfStock ? 0.7 : 1,
        },
      ]}
      elevation={1}
    >
      <Pressable
        onPress={() => !outOfStock && onPress(product)}
        style={({ pressed }) => [
          styles.pressable,
          pressed && !outOfStock && { backgroundColor: '#f9f9f9' },
        ]}
      >
        {/* Top Section: Icon & Stock */}
        <View style={styles.topSection}>
          <View style={[styles.iconContainer, { backgroundColor: theme.colors.primaryContainer }]}>
            <MaterialCommunityIcons
              name="package-variant-closed"
              size={22}
              color={theme.colors.primary}
            />
          </View>
          <View style={[styles.stockBadge, { backgroundColor: stockBg }]}>
            <Text style={[styles.stockText, { color: stockColor }]}>
              {outOfStock ? 'Rupture' : `${available} ${product.unit}`}
            </Text>
          </View>
        </View>

        {/* Product Info */}
        <View style={styles.infoSection}>
          <Text variant="labelMedium" numberOfLines={1} style={styles.skuText}>
            {product.sku}
          </Text>
          <Text variant="titleSmall" numberOfLines={2} style={styles.nameText}>
            {product.name}
          </Text>
        </View>

        {/* Bottom Section: Price & Action */}
        <View style={styles.bottomSection}>
          <View style={styles.priceContainer}>
            <Text variant="titleMedium" style={styles.currency}>$</Text>
            <Text variant="titleLarge" style={styles.priceText}>
              {typeof product.price === 'number'
                ? product.price.toFixed(2)
                : parseFloat(String(product.price)).toFixed(2)}
            </Text>
          </View>

          {!outOfStock && (
            <View style={[styles.addButton, { backgroundColor: theme.colors.primary }]}>
              <MaterialCommunityIcons name="plus" size={18} color="#FFF" />
            </View>
          )}
        </View>
      </Pressable>
    </Surface>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  pressable: {
    padding: 12,
    flex: 1,
  },
  topSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stockBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  stockText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  infoSection: {
    marginBottom: 12,
    minHeight: 54, // Ensure consistency
  },
  skuText: {
    color: '#999',
    letterSpacing: 0.5,
    marginBottom: 2,
    fontSize: 10,
  },
  nameText: {
    fontWeight: '800',
    lineHeight: 18,
    color: '#1a1a1a',
  },
  bottomSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  currency: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a1a1a',
    marginRight: 1,
  },
  priceText: {
    fontWeight: '900',
    color: '#1a1a1a',
    letterSpacing: -0.5,
  },
  addButton: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
  },
});
