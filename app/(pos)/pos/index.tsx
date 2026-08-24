import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  RefreshControl,
  ScrollView,
  Pressable,
} from 'react-native';
import {
  Text,
  Searchbar,
  Button,
  ActivityIndicator,
  useTheme,
  Surface,
  Chip,
  Avatar,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { retailersService, ShopStockItem } from '@/services/retailers.service';
import { useCartStore } from '@/store/cart-store';
import { useOfflineStore } from '@/store/offline-store';
import { useAuthStore } from '@/store/auth-store';
import { ProductCard } from '@/components/pos/product-card';
import type { Product } from '@/lib/types';

/** Map the retailer stock item shape → Product shape used by cart */
function stockToProduct(s: ShopStockItem): Product & { availableQty: number } {
  return {
    id: s.product.id,
    sku: s.product.sku,
    name: s.product.name,
    unit: s.product.unit,
    price: parseFloat(s.product.price),
    costPrice: 0,
    category: s.product.category,
    createdAt: '',
    stock: [{ quantity: parseInt(s.quantity, 10), reserved: parseInt(s.reserved, 10) }],
    availableQty: Math.max(0, parseInt(s.quantity, 10) - parseInt(s.reserved, 10)),
  };
}

export default function POSScreen() {
  const theme = useTheme();
  const user = useAuthStore((s) => s.user);
  const { items, total, addItem, selectedShop, itemCount } = useCartStore();
  const pendingCount = useOfflineStore((s) => s.queue.length);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const canChangeShop = useMemo(() => {
    if (!user) return false;
    const roles = Array.isArray(user.roles)
      ? user.roles.map((r: any) => (typeof r === 'string' ? r : r.name).toUpperCase())
      : [];
    const directorRoles = [
      'ADMIN',
      'SUPER_ADMIN',
      'DIRECTOR',
      'CEO',
      'DG',
      'DIRECTEUR_GENERAL',
      'DIRECTEUR_COMMERCIAL',
      'DIRECTOR_COMMERCIAL',
    ];
    return roles.some((role: string) => directorRoles.includes(role));
  }, [user]);

  // ── Guard: redirect to shop picker if no shop selected ────────────────────
  useEffect(() => {
    if (!selectedShop) {
      router.replace('/shop-select');
    }
  }, [selectedShop]);

  const handleChangeShop = () => {
    if (!canChangeShop) return;
    useCartStore.getState().setSelectedShop(null);
    router.replace('/shop-select');
  };

  const {
    data,
    isLoading,
    isRefetching,
    refetch,
    error,
  } = useQuery({
    queryKey: ['shop-stock', selectedShop?.id],
    queryFn: async () => {
      if (!selectedShop) return { stock: [] };
      return await retailersService.getShopStock(selectedShop.id);
    },
    enabled: !!selectedShop,
  });

  const allProducts = useMemo(() => (data?.stock ?? []).map(stockToProduct), [data?.stock]);

  const categories = useMemo(() => {
    const cats = new Set<string>();
    allProducts.forEach((p) => {
      if (p.category) cats.add(p.category);
    });
    return Array.from(cats);
  }, [allProducts]);

  const filteredProducts = useMemo(() => {
    return allProducts.filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.sku.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = !selectedCategory || p.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [allProducts, search, selectedCategory]);

  const handleAddToCart = (product: Product) => {
    addItem(product);
  };

  if (!selectedShop) return null;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* --- HEADER --- */}
      <Surface style={styles.header} elevation={0}>
        <View style={styles.headerTop}>
          <Pressable
            style={styles.shopInfo}
            onPress={canChangeShop ? handleChangeShop : undefined}
            disabled={!canChangeShop}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Text variant="titleLarge" style={styles.shopName}>
                {selectedShop.name}
              </Text>
              {canChangeShop && (
                <Chip
                  compact
                  onPress={handleChangeShop}
                  style={{ backgroundColor: theme.colors.primaryContainer, height: 26, justifyContent: 'center' }}
                  textStyle={{ color: theme.colors.primary, fontWeight: '700', fontSize: 11 }}
                >
                  Changer
                </Chip>
              )}
            </View>
            <View style={styles.locationContainer}>
              <MaterialCommunityIcons name="store-outline" size={14} color={theme.colors.onSurfaceVariant} />
              <Text variant="bodySmall" style={styles.locationHeader}>
                {selectedShop.address || 'Point de vente'}
              </Text>
            </View>
            {pendingCount > 0 && (
              <View style={styles.offlineBadge}>
                <MaterialCommunityIcons name="cloud-off-outline" size={12} color="#fff" />
                <Text style={styles.offlineBadgeText}>{pendingCount} en attente</Text>
              </View>
            )}
          </Pressable>
          <Pressable onPress={() => router.push('/(pos)/profile')}>
            <Avatar.Text
              size={40}
              label={user?.fullName?.split(' ').map((n: string) => n[0]).join('').toUpperCase() || 'U'}
              style={{ backgroundColor: theme.colors.primaryContainer }}
              labelStyle={{ color: theme.colors.primary, fontWeight: '700' }}
            />
          </Pressable>
        </View>

        {/* --- SEARCH --- */}
        <View style={styles.searchContainer}>
          <Searchbar
            placeholder="Rechercher..."
            value={search}
            onChangeText={setSearch}
            style={styles.searchBar}
            iconColor={theme.colors.primary}
            inputStyle={styles.searchInput}
          />
        </View>

        {/* --- CATEGORIES --- */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesScroll}
        >
          <Chip
            selected={!selectedCategory}
            onPress={() => setSelectedCategory(null)}
            style={styles.categoryChip}
            showSelectedOverlay
            mode="flat"
            textStyle={{ fontWeight: !selectedCategory ? '700' : '400' }}
          >
            Tout
          </Chip>
          {categories.map((cat) => (
            <Chip
              key={cat}
              selected={selectedCategory === cat}
              onPress={() => setSelectedCategory(cat)}
              style={styles.categoryChip}
              showSelectedOverlay
              mode="flat"
              textStyle={{ fontWeight: selectedCategory === cat ? '700' : '400' }}
            >
              {cat}
            </Chip>
          ))}
        </ScrollView>
      </Surface>

      {/* --- CONTENT --- */}
      <View style={styles.content}>
        {isLoading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text variant="bodyMedium" style={styles.loadingText}>
              Préparation de votre inventaire...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.centered}>
            <MaterialCommunityIcons name="alert-circle-outline" size={48} color={theme.colors.error} />
            <Text variant="titleMedium" style={{ color: theme.colors.error, marginTop: 12 }}>
              Une erreur est survenue
            </Text>
            <Button mode="contained" onPress={() => refetch()} style={{ marginTop: 16 }}>
              Réessayer
            </Button>
          </View>
        ) : (
          <FlatList
            data={filteredProducts}
            keyExtractor={(item) => item.id}
            numColumns={2}
            contentContainerStyle={styles.grid}
            columnWrapperStyle={styles.gridRow}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={refetch}
                tintColor={theme.colors.primary}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <MaterialCommunityIcons
                  name={search || selectedCategory ? 'magnify' : 'package-variant'}
                  size={64}
                  color={theme.colors.surfaceVariant}
                />
                <Text variant="titleMedium" style={styles.emptyTitle}>
                  {search || selectedCategory ? 'Aucun résultat' : 'Inventaire vide'}
                </Text>
                <Text variant="bodyMedium" style={styles.emptySubtitle}>
                  {search || selectedCategory
                    ? "Essayez avec d'autres critères de recherche."
                    : "Aucun produit n'est disponible dans cette boutique."}
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <View style={styles.productCardWrapper}>
                <ProductCard product={item} onPress={handleAddToCart} />
              </View>
            )}
            style={{ flex: 1 }}
          />
        )}
      </View>

      {/* --- FOOTER / CART INDICATOR --- */}
      {itemCount > 0 && (
        <Surface style={styles.cartFooter} elevation={4}>
          <Pressable
            style={styles.cartButton}
            onPress={() => router.push('/(pos)/pos/checkout')}
          >
            <View style={styles.cartInfo}>
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{itemCount}</Text>
              </View>
              <View style={{ marginLeft: 12 }}>
                <Text variant="labelLarge" style={styles.cartTotalLabel}>
                  Panier
                </Text>
                <Text variant="titleLarge" style={styles.cartTotalPrice}>
                  ${total.toFixed(2)}
                </Text>
              </View>
            </View>
            <View style={[styles.checkoutBtn, { backgroundColor: theme.colors.primary }]}>
                <Text style={styles.checkoutText}>Payer</Text>
                <MaterialCommunityIcons name="chevron-right" size={20} color="#FFF" />
            </View>
          </Pressable>
        </Surface>
      )}

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingTop: 8,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    backgroundColor: '#FFF',
    paddingBottom: 12,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  shopInfo: {
    flex: 1,
    marginRight: 16,
  },
  shopName: {
    fontWeight: '800',
    color: '#1a1a1a',
    letterSpacing: -0.5,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  locationHeader: {
    marginLeft: 4,
    color: '#666',
  },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF9800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginTop: 6,
    alignSelf: 'flex-start',
    gap: 4,
  },
  offlineBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
  },
  searchContainer: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  searchBar: {
    borderRadius: 14,
    backgroundColor: '#f5f5f5',
    elevation: 0,
    height: 48,
  },
  searchInput: {
    minHeight: 0,
  },
  categoriesScroll: {
    paddingHorizontal: 20,
    gap: 8,
    paddingBottom: 4,
  },
  categoryChip: {
    borderRadius: 12,
  },
  content: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  loadingText: {
    marginTop: 16,
    color: '#666',
  },
  grid: {
    padding: 16,
    paddingTop: 8,
    paddingBottom: 100, // Space for footer
  },
  gridRow: {
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  productCardWrapper: {
    width: '48.5%',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
  },
  emptyTitle: {
    marginTop: 16,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  emptySubtitle: {
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 40,
    color: '#666',
  },
  cartFooter: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    borderRadius: 20,
    backgroundColor: '#FFF',
    padding: 4,
  },
  cartButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    paddingLeft: 16,
  },
  cartInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cartBadge: {
    backgroundColor: '#1a1a1a',
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartBadgeText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '800',
  },
  cartTotalLabel: {
    color: '#666',
    marginBottom: -4,
  },
  cartTotalPrice: {
    fontWeight: '900',
    color: '#1a1a1a',
  },
  checkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 16,
  },
  checkoutText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 16,
    marginRight: 4,
  },
});
