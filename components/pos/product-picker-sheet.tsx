import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { SearchField } from '@/components/ui/search-field';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { InfoBanner } from '@/components/ui/info-banner';
import { SkeletonList } from '@/components/ui/skeleton';
import { AppButton } from '@/components/ui/buttons';
import { colors, layout, type } from '@/lib/design/tokens';
import { formatMoney, formatQty, pluralizeUnit } from '@/lib/pos/format';
import { parseQuantity } from '@/lib/pos/money';
import { getErrorMessage } from '@/lib/pos/errors';
import type { PosStockItem } from '@/lib/pos/types';
import { useStock } from '@/hooks/pos/queries';
import { useDebouncedValue } from '@/hooks/use-debounced-value';

export interface ProductPickerSelection {
  product: PosStockItem;
  quantity: number | null;
}

interface ProductPickerSheetProps {
  visible: boolean;
  onDismiss: () => void;
  selections: ProductPickerSelection[];
  onSetQuantity: (product: PosStockItem, quantity: number | null) => void;
}

export function ProductPickerSheet({
  visible,
  onDismiss,
  selections,
  onSetQuantity,
}: ProductPickerSheetProps) {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);
  const stock = useStock(debouncedSearch, false);

  useEffect(() => {
    if (!visible) setSearch('');
  }, [visible]);

  const quantityByProduct = useMemo(() => {
    const map = new Map<string, number | null>();
    selections.forEach((selection) => map.set(selection.product.productId, selection.quantity));
    return map;
  }, [selections]);

  const selectedCount = selections.filter((selection) => (selection.quantity ?? 0) > 0).length;

  const renderList = () => {
    if (stock.isLoading) return <SkeletonList rows={4} />;
    if (stock.isError) {
      return (
        <InfoBanner
          tone="error"
          message={getErrorMessage(stock.error)}
          actionLabel="Réessayer"
          onAction={() => stock.refetch()}
        />
      );
    }
    const items = stock.data?.items ?? [];
    if (items.length === 0) {
      return (
        <View style={styles.empty}>
          <MaterialCommunityIcons name="package-variant" size={28} color={colors.brand} />
          <Text style={styles.emptyTitle}>
            {search.trim() ? 'Aucun produit trouvé' : 'Aucun produit dans ce dépôt'}
          </Text>
          <Text style={styles.emptyBody}>
            {search.trim()
              ? 'Essayez un autre nom ou une autre référence.'
              : 'Les produits du dépôt apparaîtront ici.'}
          </Text>
        </View>
      );
    }
    return (
      <View>
        {items.map((product, index) => {
          const quantity = quantityByProduct.get(product.productId) ?? null;
          const currentStock = parseQuantity(product.quantity) ?? 0;
          return (
            <View key={product.productId}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{product.name}</Text>
                  <Text style={styles.rowSubtitle}>
                    {product.sku} · {formatMoney(product.price)} / {product.unit}
                  </Text>
                  <Text style={styles.rowSubtitle}>
                    {currentStock > 0
                      ? `En stock : ${formatQty(product.quantity)} ${pluralizeUnit(product.unit, currentStock)}`
                      : 'Stock actuel : 0'}
                  </Text>
                </View>
                <QuantityStepper
                  value={quantity}
                  onChange={(value) => onSetQuantity(product, value)}
                  min={0}
                  unit={product.unit}
                />
              </View>
            </View>
          );
        })}
      </View>
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onDismiss={onDismiss}
      title="Ajouter des produits"
      subtitle="Produits du dépôt"
      scroll
      footer={
        <AppButton
          label={`Terminé (${selectedCount} produit${selectedCount > 1 ? 's' : ''})`}
          icon="check"
          onPress={onDismiss}
        />
      }
    >
      <View style={styles.searchWrap}>
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher un produit…"
        />
      </View>
      {renderList()}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    marginBottom: layout.sm,
  },
  row: {
    gap: layout.sm,
    paddingVertical: layout.md,
    paddingHorizontal: layout.xs,
  },
  rowText: {
    gap: 2,
  },
  rowTitle: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  rowSubtitle: {
    ...type.caption,
    color: colors.muted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginLeft: layout.xs,
  },
  empty: {
    alignItems: 'center',
    gap: layout.sm,
    paddingVertical: layout['2xl'],
    paddingHorizontal: layout.lg,
  },
  emptyTitle: {
    ...type.bodyStrong,
    color: colors.ink,
    textAlign: 'center',
  },
  emptyBody: {
    ...type.body,
    color: colors.muted,
    textAlign: 'center',
  },
});
