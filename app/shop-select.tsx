import React, { useEffect } from 'react';
import { View, FlatList, StyleSheet, Image } from 'react-native';
import {
  Text,
  Card,
  ActivityIndicator,
  useTheme,
  Button,
  Chip,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { retailersService, RetailerShop } from '@/services/retailers.service';
import { useCartStore } from '@/store/cart-store';
import { useAuthStore } from '@/store/auth-store';

export default function ShopSelectScreen() {
  const theme = useTheme();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const setSelectedShop = useCartStore((s) => s.setSelectedShop);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['retailer-shops'],
    queryFn: () => retailersService.getShops({ status: 'ACTIVE', myShops: true }),
  });

  const shops = (data?.shops ?? []).filter((s) => {
    if (s.status !== 'ACTIVE') return false;
    if (!s.manager) return false;
    
    const managerFullName = `${s.manager.firstName} ${s.manager.lastName}`.trim().toLowerCase();
    const userFullName = user?.fullName?.trim().toLowerCase() || '';
    
    const isNameMatch = managerFullName === userFullName;
    const isPhoneMatch = s.manager.phone && user?.phone && s.manager.phone === user?.phone;
    
    return isNameMatch || isPhoneMatch;
  });

  // ── Auto-redirect if only 1 shop ──────────────────────────────────────────
  useEffect(() => {
    if (shops.length === 1) {
      console.log('[ShopSelect] Only 1 shop — auto-selecting:', shops[0].name);
      handleSelectShop(shops[0]);
    }
  }, [shops.length]);

  const handleSelectShop = (shop: RetailerShop) => {
    setSelectedShop(shop);
    router.replace('/(pos)/pos');
  };

  // ── Loading ────────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, styles.centered, { backgroundColor: theme.colors.background }]}>
      <View style={styles.logoContainer}>
        <Image
          source={require('@/assets/images/logo.png')}
          style={styles.logoLarge}
          resizeMode="contain"
        />
      </View>
        <ActivityIndicator size="large" color={theme.colors.primary} style={{ marginTop: 24 }} />
        <Text style={{ color: theme.colors.onSurfaceVariant, marginTop: 12 }}>
          Chargement des boutiques…
        </Text>
      </SafeAreaView>
    );
  }

  // ── Error ─────────────────────────────────────────────────────────────────
  if (error) {
    return (
      <SafeAreaView style={[styles.container, styles.centered, { backgroundColor: theme.colors.background }]}>
        <MaterialCommunityIcons name="store-alert-outline" size={48} color={theme.colors.error} />
        <Text style={{ color: theme.colors.error, marginTop: 12, fontWeight: '600' }}>
          Impossible de charger les boutiques
        </Text>
        <Text style={{ color: theme.colors.onSurfaceVariant, marginTop: 4, fontSize: 12 }}>
          {(error as any)?.message}
        </Text>
        <Button onPress={() => refetch()} style={{ marginTop: 16 }}>Réessayer</Button>
      </SafeAreaView>
    );
  }

  // ── No shops/Access Restricted ─────────────────────────────────────────────
  if (!isLoading && !error && shops.length === 0) {
    return (
      <SafeAreaView style={[styles.container, styles.centered, { backgroundColor: theme.colors.background }]}>
        <View style={styles.errorCardContainer}>
          <Card style={[styles.errorCard, { backgroundColor: theme.colors.surface }]} elevation={3}>
            <Card.Content style={styles.errorCardContent}>
              <View style={[styles.alertIconContainer, { backgroundColor: theme.colors.errorContainer }]}>
                <MaterialCommunityIcons
                  name="store-remove-outline"
                  size={48}
                  color={theme.colors.error}
                />
              </View>

              <Text variant="headlineSmall" style={[styles.errorTitle, { color: theme.colors.onSurface }]}>
                Accès aux boutiques requis
              </Text>

              <Text variant="bodyMedium" style={[styles.errorMessage, { color: theme.colors.onSurfaceVariant }]}>
                Bonjour <Text style={{ fontWeight: '700', color: theme.colors.onSurface }}>{user?.fullName || 'Utilisateur'}</Text>,{'\n\n'}
                {"Votre compte n'est actuellement associé à aucune boutique active. Veuillez contacter votre administrateur pour vous attribuer l'accès à un point de vente."}
              </Text>

              <View style={styles.actionButtons}>
                <Button
                  mode="contained"
                  onPress={() => refetch()}
                  icon="refresh"
                  style={styles.actionButton}
                  contentStyle={styles.actionButtonContent}
                >
                  Rafraîchir
                </Button>
                <Button
                  mode="outlined"
                  onPress={() => logout()}
                  icon="logout"
                  textColor={theme.colors.error}
                  style={[styles.actionButton, { borderColor: theme.colors.error }]}
                  contentStyle={styles.actionButtonContent}
                >
                  Déconnexion
                </Button>
              </View>
            </Card.Content>
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  // ── Shop list ──────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.colors.primary }]}>
        <Image
          source={require('@/assets/images/logo.png')}
          style={styles.logoSmall}
          resizeMode="contain"
        />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text variant="titleMedium" style={{ color: '#fff', fontWeight: '700' }}>
            Choisissez votre boutique
          </Text>
          <Text variant="bodySmall" style={{ color: 'rgba(255,255,255,0.75)' }}>
            Bonjour, {user?.fullName}
          </Text>
        </View>
      </View>

      <FlatList
        data={shops}
        style={{ flex: 1 }}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.centered}>
            <MaterialCommunityIcons name="store-off-outline" size={48} color={theme.colors.onSurfaceVariant} />
            <Text style={{ color: theme.colors.onSurfaceVariant, marginTop: 12 }}>
              Aucune boutique active trouvée.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Card
            style={[styles.shopCard, { backgroundColor: theme.colors.surface }]}
            elevation={2}
            onPress={() => handleSelectShop(item)}
          >
            <Card.Content style={styles.shopCardContent}>
              {/* Icon */}
              <View style={[styles.shopIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                <MaterialCommunityIcons
                  name="store-outline"
                  size={28}
                  color={theme.colors.primary}
                />
              </View>
              {/* Info */}
              <View style={{ flex: 1 }}>
                <Text variant="titleMedium" style={{ fontWeight: '700' }}>
                  {item.name}
                </Text>
                {item.address ? (
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    📍 {item.address}
                  </Text>
                ) : null}
                {item.manager ? (
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    👤 {item.manager.firstName} {item.manager.lastName}
                  </Text>
                ) : null}
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                  <Chip
                    compact
                    style={{ backgroundColor: theme.colors.primaryContainer }}
                    textStyle={{ color: theme.colors.primary, fontWeight: '700', fontSize: 10 }}
                  >
                    {item._count?.stock ?? 0} produits
                  </Chip>
                  <Chip
                    compact
                    style={{ backgroundColor: item.status === 'ACTIVE' ? '#E8F5E9' : '#FFEBEE' }}
                    textStyle={{
                      color: item.status === 'ACTIVE' ? '#2E7D32' : '#B71C1C',
                      fontWeight: '700',
                      fontSize: 10,
                    }}
                  >
                    {item.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                  </Chip>
                </View>
              </View>
              {/* Arrow */}
              <MaterialCommunityIcons
                name="chevron-right"
                size={24}
                color={theme.colors.onSurfaceVariant}
              />
            </Card.Content>
          </Card>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  logoContainer: {
    marginBottom: 8,
  },
  logoLarge: {
    width: 80,
    height: 80,
  },
  logoSmall: {
    width: 44,
    height: 44,
    backgroundColor: '#fff',
    borderRadius: 22,
  },
  logoText: { color: '#fff', fontWeight: '800', fontSize: 14, letterSpacing: 1 },
  list: { padding: 16, gap: 12 },
  shopCard: { borderRadius: 16 },
  shopCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  shopIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorCardContainer: {
    width: '100%',
    maxWidth: 450,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorCard: {
    width: '100%',
    borderRadius: 24,
  },
  errorCardContent: {
    alignItems: 'center',
    gap: 24,
    padding: 24,
  },
  alertIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  errorTitle: {
    fontWeight: '800',
    textAlign: 'center',
  },
  errorMessage: {
    textAlign: 'center',
    lineHeight: 22,
  },
  actionButtons: {
    width: '100%',
    gap: 12,
    marginTop: 16,
  },
  actionButton: {
    borderRadius: 12,
  },
  actionButtonContent: {
    paddingVertical: 8,
  },
});
