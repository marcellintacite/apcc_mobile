import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';

import { Screen } from '@/components/ui/screen';
import { AppHeader } from '@/components/ui/app-header';
import { SearchField } from '@/components/ui/search-field';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { StatusChip } from '@/components/ui/status-chip';
import { SkeletonList } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { colors, layout, radius, tones, type } from '@/lib/design/tokens';
import { formatDateShort, formatMoney, formatQty, pluralizeUnit, shortRef } from '@/lib/pos/format';
import { getErrorMessage } from '@/lib/pos/errors';
import { PURCHASE_STATUS } from '@/lib/pos/labels';
import { parseQuantity } from '@/lib/pos/money';
import type { PosStockItem, Purchase } from '@/lib/pos/types';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { usePosContext, usePurchases, useStock } from '@/hooks/pos/queries';

type StockTab = 'stock' | 'receiving';

function StockRow({ item }: { item: PosStockItem }) {
  const quantity = parseQuantity(item.quantity) ?? 0;
  const outOfStock = quantity <= 0;

  return (
    <View style={styles.stockCard}>
      <View style={[styles.stockIcon, outOfStock && styles.stockIconMuted]}>
        <MaterialCommunityIcons
          name="package-variant-closed"
          size={20}
          color={outOfStock ? colors.muted : colors.brand}
        />
      </View>
      <View style={styles.stockInfo}>
        <Text style={styles.stockName} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.stockMeta} numberOfLines={1}>
          {item.sku ? `${item.sku} · ` : ''}
          {formatMoney(item.price)}
        </Text>
      </View>
      <View style={styles.stockQty}>
        <Text
          style={[styles.stockQtyValue, outOfStock && styles.stockQtyDanger]}
        >
          {formatQty(item.quantity)}
        </Text>
        <Text
          style={[styles.stockQtyLabel, outOfStock && styles.stockQtyDanger]}
          numberOfLines={1}
        >
          {outOfStock ? 'Rupture' : pluralizeUnit(item.unit, quantity)}
        </Text>
      </View>
    </View>
  );
}

function PurchaseCard({ purchase, onPress }: { purchase: Purchase; onPress: () => void }) {
  const count = purchase.items.length;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Envoi ${shortRef(purchase.id)}`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.cardTop}>
        <Text style={styles.cardTitle}>Envoi #{shortRef(purchase.id)}</Text>
        <StatusChip
          label={PURCHASE_STATUS[purchase.status].label}
          tone={PURCHASE_STATUS[purchase.status].tone}
        />
      </View>
      <Text style={styles.cardCaption}>
        {formatDateShort(purchase.dispatchedAt ?? purchase.createdAt)}
      </Text>
      <View style={styles.cardBottom}>
        <Text style={styles.cardBody}>
          {count} produit{count > 1 ? 's' : ''} · {formatMoney(purchase.expectedTotal)}{' '}
          {count > 1 ? 'attendus' : 'attendu'}
        </Text>
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.muted} />
      </View>
    </Pressable>
  );
}

export default function StockScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();

  const context = usePosContext();
  const purchases = usePurchases('DISPATCHED');

  const [tab, setTab] = useState<StockTab>(
    params.tab === 'receiving' ? 'receiving' : 'stock',
  );
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);
  const stock = useStock(debouncedSearch, false);

  useEffect(() => {
    if (params.tab === 'receiving') setTab('receiving');
  }, [params.tab]);

  const products = stock.data?.items ?? [];
  const pendingPurchases = purchases.data?.items ?? [];
  const pendingCount =
    purchases.data?.items.length ?? context.data?.pendingOperations.dispatchedPurchases ?? 0;
  const outOfStockCount = products.filter((p) => (parseQuantity(p.quantity) ?? 0) <= 0).length;
  const trimmedSearch = search.trim();

  const shopName = context.data?.shop.name ?? 'Stock du dépôt';

  const header = (
    <View style={styles.headerBlock}>
      <AppHeader brand title="Stock" subtitle={shopName} />
      <SegmentedControl<StockTab>
        options={[
          { label: stock.isLoading ? 'Stock' : `Stock (${products.length})`, value: 'stock' },
          { label: `À recevoir (${pendingCount})`, value: 'receiving' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'stock' ? (
        <View style={styles.searchWrap}>
          <SearchField
            value={search}
            onChangeText={setSearch}
            placeholder="Rechercher un produit…"
          />
        </View>
      ) : null}
    </View>
  );

  const refreshAll = () => {
    context.refetch();
    stock.refetch();
    purchases.refetch();
  };

  const renderStockTab = () => {
    const empty = stock.isLoading ? (
      <View style={styles.state}>
        <SkeletonList rows={5} />
      </View>
    ) : stock.isError ? (
      <View style={styles.state}>
        <ErrorState message={getErrorMessage(stock.error)} onRetry={() => stock.refetch()} />
      </View>
    ) : trimmedSearch ? (
      <View style={styles.state}>
        <EmptyState
          icon="magnify-close"
          title="Aucun résultat"
          description={`Aucun produit ne correspond à « ${trimmedSearch} ».`}
          secondaryLabel="Effacer la recherche"
          onSecondary={() => setSearch('')}
        />
      </View>
    ) : (
      <View style={styles.state}>
        <EmptyState
          icon="package-variant-closed"
          title="Aucun produit dans le stock"
          description="Les produits reçus de la compagnie apparaîtront ici."
        />
      </View>
    );

    return (
      <FlatList<PosStockItem>
        style={styles.list}
        data={products}
        keyExtractor={(item) => item.productId}
        renderItem={({ item }) => <StockRow item={item} />}
        ListHeaderComponent={
          products.length > 0 ? (
            <Text style={styles.summary}>
              {products.length} produit{products.length > 1 ? 's' : ''}
              {outOfStockCount > 0 ? ` · ${outOfStockCount} en rupture` : ''}
            </Text>
          ) : null
        }
        ListEmptyComponent={empty}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshing={stock.isRefetching}
        onRefresh={refreshAll}
      />
    );
  };

  const renderReceivingTab = () => {
    const empty = purchases.isLoading ? (
      <View style={styles.state}>
        <SkeletonList rows={2} />
      </View>
    ) : purchases.isError ? (
      <View style={styles.state}>
        <ErrorState
          message={getErrorMessage(purchases.error)}
          onRetry={() => purchases.refetch()}
        />
      </View>
    ) : (
      <View style={styles.state}>
        <EmptyState
          icon="package-variant-closed"
          title="Aucun envoi à recevoir"
          description="Lorsque la compagnie expédie vers votre dépôt, l’envoi apparaît ici."
        />
      </View>
    );

    return (
      <FlatList<Purchase>
        style={styles.list}
        data={pendingPurchases}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <PurchaseCard
            purchase={item}
            onPress={() => router.push(`/stock/receive/${item.id}`)}
          />
        )}
        ListEmptyComponent={empty}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshing={purchases.isRefetching}
        onRefresh={refreshAll}
      />
    );
  };

  return (
    <Screen header={header} padded={false}>
      <View style={styles.body} key={tab}>
        {tab === 'stock' ? renderStockTab() : renderReceivingTab()}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
  headerBlock: {
    gap: layout.sm,
  },
  searchWrap: {
    marginTop: layout.xs,
  },
  list: {
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
    paddingHorizontal: layout.page,
    paddingTop: layout.md,
    paddingBottom: layout.section,
    gap: layout.sm,
  },
  summary: {
    ...type.caption,
    color: colors.muted,
    marginBottom: layout.xs,
  },
  state: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: layout.xl,
  },
  stockCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.md,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: layout.md,
    paddingVertical: layout.md,
    minHeight: 64,
  },
  stockIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stockIconMuted: {
    backgroundColor: tones.neutral.bg,
  },
  stockInfo: {
    flex: 1,
    gap: 2,
  },
  stockName: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  stockMeta: {
    ...type.caption,
    color: colors.muted,
  },
  stockQty: {
    alignItems: 'flex-end',
    gap: 2,
    minWidth: 64,
  },
  stockQtyValue: {
    ...type.amount,
    color: colors.ink,
  },
  stockQtyDanger: {
    color: tones.error.fg,
  },
  stockQtyLabel: {
    ...type.caption,
    color: colors.muted,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: layout.card,
    gap: layout.xs,
  },
  cardPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: layout.sm,
  },
  cardTitle: {
    ...type.bodyStrong,
    color: colors.ink,
    flex: 1,
  },
  cardCaption: {
    ...type.caption,
    color: colors.muted,
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: layout.sm,
    marginTop: layout.xs,
  },
  cardBody: {
    ...type.body,
    color: colors.ink,
    flex: 1,
  },
});
