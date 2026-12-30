import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { IconButton, Text } from 'react-native-paper';
import * as Haptics from 'expo-haptics';

import { Screen } from '@/components/ui/screen';
import { AppHeader } from '@/components/ui/app-header';
import { SearchField } from '@/components/ui/search-field';
import { MoneyText } from '@/components/ui/money-text';
import { SkeletonList } from '@/components/ui/skeleton';
import { EmptyState, ErrorState, NoShopState, PermissionDeniedState } from '@/components/ui/state-views';
import { AppButton } from '@/components/ui/buttons';
import { DayBar, DayGate } from '@/components/pos/day-status';
import { ProductCard } from '@/components/pos/product-card';
import { CartSheet } from '@/components/pos/cart-sheet';
import { colors, layout, radius, type } from '@/lib/design/tokens';
import { POS_PERMISSIONS } from '@/lib/pos/constants';
import { getErrorMessage, getPosErrorCode, POS_ERROR_CODES } from '@/lib/pos/errors';
import { parseQuantity } from '@/lib/pos/money';
import type { PosStockItem } from '@/lib/pos/types';
import { useCurrentCashSession, usePosContext, useStock } from '@/hooks/pos/queries';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { selectCartTotal, useCartStore } from '@/store/cart-store';
import { useAuthStore } from '@/store/auth-store';

export default function SellScreen() {
  const router = useRouter();
  const context = usePosContext();
  const current = useCurrentCashSession();
  const logout = useAuthStore((state) => state.logout);
  const { width: windowWidth } = useWindowDimensions();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);
  const stock = useStock(debouncedSearch, true);

  const lines = useCartStore((state) => state.lines);
  const addItem = useCartStore((state) => state.addItem);
  const cartTotal = useCartStore(selectCartTotal);
  const [cartVisible, setCartVisible] = useState(false);

  const qtyById = useMemo(() => {
    const map = new Map<string, number>();
    lines.forEach((line) => map.set(line.productId, line.quantity));
    return map;
  }, [lines]);

  const cartCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const gridWidth = Math.min(windowWidth, layout.contentMaxWidth) - layout.page * 2;
  const columns = gridWidth >= 480 ? 3 : 2;

  const handleAdd = (product: PosStockItem) => {
    const inCart = qtyById.get(product.productId) ?? 0;
    const stockQuantity = parseQuantity(product.quantity) ?? 0;
    if (inCart >= stockQuantity) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      return;
    }
    Haptics.selectionAsync().catch(() => {});
    addItem(product);
  };

  const historyButton = (
    <IconButton
      icon="receipt-text-clock-outline"
      size={22}
      iconColor={colors.ink}
      onPress={() => router.push('/sales')}
      accessibilityLabel="Historique des ventes"
      style={styles.headerIcon}
    />
  );

  if (context.isLoading || current.isLoading) {
    return (
      <Screen padded>
        <AppHeader title="Vendre" brand subtitle={context.data?.shop.name} />
        <SkeletonList rows={6} />
      </Screen>
    );
  }

  if (context.isError) {
    const code = getPosErrorCode(context.error);
    if (
      code === POS_ERROR_CODES.noAssignedShop ||
      code === POS_ERROR_CODES.shopInactive
    ) {
      const inactive = code === POS_ERROR_CODES.shopInactive;
      return (
        <Screen padded>
          <AppHeader title="Vendre" brand />
          <NoShopState
            title={inactive ? 'Dépôt inactif' : undefined}
            message={
              inactive
                ? 'Votre dépôt est inactif. Contactez le Directeur Commercial.'
                : undefined
            }
            onRetry={() => context.refetch()}
            onLogout={() => {
              void logout();
            }}
          />
        </Screen>
      );
    }
    return (
      <Screen padded>
        <AppHeader title="Vendre" brand />
        <ErrorState message={getErrorMessage(context.error)} onRetry={() => context.refetch()} />
      </Screen>
    );
  }

  if (current.isError) {
    return (
      <Screen padded>
        <AppHeader title="Vendre" brand subtitle={context.data?.shop.name} />
        <ErrorState message={getErrorMessage(current.error)} onRetry={() => current.refetch()} />
      </Screen>
    );
  }

  const permissions = context.data?.permissions ?? [];
  if (!permissions.includes(POS_PERMISSIONS.access)) {
    return (
      <Screen padded>
        <AppHeader title="Vendre" brand />
        <PermissionDeniedState />
      </Screen>
    );
  }

  const shopName = context.data?.shop.name ?? 'Vendre';
  const session = current.data?.session ?? null;
  const closedToday = current.data?.lastClosedSession ?? null;

  if (!session) {
    return (
      <Screen
        scroll
        header={<AppHeader title="Vendre" brand subtitle={shopName} right={historyButton} />}
        refreshing={current.isRefetching}
        onRefresh={() => current.refetch()}
      >
        <View style={styles.gateWrap}>
          <DayGate
            closedToday={closedToday}
            onOpen={() => router.push('/day/open')}
            onViewDay={() => router.push('/day')}
          />
        </View>
      </Screen>
    );
  }

  const products = stock.data?.items ?? [];
  const trimmedSearch = search.trim();
  const gridData: (PosStockItem | null)[] =
    products.length === 0 || products.length % columns === 0
      ? products
      : [
          ...products,
          ...Array.from({ length: columns - (products.length % columns) }, () => null),
        ];

  const header = (
    <View style={styles.headerBlock}>
      <AppHeader title="Vendre" brand subtitle={shopName} right={historyButton} />
      <SearchField value={search} onChangeText={setSearch} placeholder="Rechercher un produit…" />
    </View>
  );

  const listEmpty = stock.isLoading ? (
    <View style={styles.listState}>
      <SkeletonList rows={5} />
    </View>
  ) : stock.isError ? (
    <View style={styles.listState}>
      <ErrorState message={getErrorMessage(stock.error)} onRetry={() => stock.refetch()} />
    </View>
  ) : trimmedSearch ? (
    <View style={styles.listState}>
      <EmptyState
        icon="magnify-close"
        title="Aucun résultat"
        description={`Aucun produit ne correspond à « ${trimmedSearch} ».`}
        secondaryLabel="Effacer la recherche"
        onSecondary={() => setSearch('')}
      />
    </View>
  ) : (
    <View style={styles.listState}>
      <EmptyState
        icon="package-variant-closed"
        title="Aucun produit en stock"
        description="Les produits seront disponibles après réception d’un envoi."
      />
    </View>
  );

  return (
    <Screen header={header} padded={false}>
      <View style={styles.body}>
        <FlatList
          key={`grid-${columns}`}
          style={styles.list}
          data={gridData}
          numColumns={columns}
          keyExtractor={(item, index) => item?.productId ?? `placeholder-${index}`}
          columnWrapperStyle={styles.gridRow}
          renderItem={({ item }) =>
            item ? (
              <ProductCard
                product={item}
                inCartQuantity={qtyById.get(item.productId) ?? 0}
                onPress={() => handleAdd(item)}
              />
            ) : (
              <View style={styles.gridPlaceholder} />
            )
          }
          ListHeaderComponent={
            <View style={styles.dayBarWrap}>
              <DayBar expectedCash={session.expectedCash} onPress={() => router.push('/day')} />
            </View>
          }
          ListEmptyComponent={listEmpty}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshing={stock.isRefetching || current.isRefetching || context.isRefetching}
          onRefresh={() => {
            stock.refetch();
            current.refetch();
            context.refetch();
          }}
          contentContainerStyle={styles.listContent}
        />

        {cartCount > 0 ? (
          <View style={styles.cartBarWrap}>
            <View style={styles.cartBar}>
              <View style={styles.cartIcon}>
                <MaterialCommunityIcons name="cart-outline" size={22} color={colors.brand} />
              </View>
              <View style={styles.cartInfo}>
                <Text style={styles.cartCount}>
                  {cartCount} article{cartCount > 1 ? 's' : ''}
                </Text>
                <MoneyText amount={cartTotal} size="md" tone="brand" />
              </View>
              <AppButton
                label="Voir le panier"
                onPress={() => setCartVisible(true)}
                fullWidth={false}
              />
            </View>
          </View>
        ) : null}

        <CartSheet
          visible={cartVisible}
          onDismiss={() => setCartVisible(false)}
          onCheckout={() => router.push('/sell/checkout')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerIcon: {
    marginRight: -8,
  },
  headerBlock: {
    gap: layout.sm,
  },
  body: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  gateWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  dayBarWrap: {
    marginBottom: layout.md,
  },
  listContent: {
    paddingHorizontal: layout.page,
    paddingTop: layout.md,
    paddingBottom: layout.section,
  },
  listState: {
    marginTop: layout.lg,
  },
  gridRow: {
    gap: layout.md,
    marginBottom: layout.md,
  },
  gridPlaceholder: {
    flex: 1,
  },
  cartBarWrap: {
    paddingHorizontal: layout.page,
    paddingTop: layout.sm,
    paddingBottom: layout.sm,
  },
  cartBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.md,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: layout.md,
    paddingVertical: layout.md,
    elevation: 2,
    shadowColor: colors.ink,
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  cartIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartInfo: {
    flex: 1,
    gap: 2,
  },
  cartCount: {
    ...type.caption,
    color: colors.muted,
  },
});
