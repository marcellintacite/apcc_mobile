import React, { useEffect, useMemo, useState } from 'react';
import { View, FlatList, StyleSheet, Image } from 'react-native';
import {
  Text,
  Card,
  ActivityIndicator,
  useTheme,
  Button,
  Chip,
  Searchbar,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { retailersService, RetailerShop } from '@/services/retailers.service';
import { useCartStore } from '@/store/cart-store';
import { useAuthStore } from '@/store/auth-store';

// Helper to normalize strings (remove accents, excess whitespace, lowercase)
const normalize = (str?: string) =>
  (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

// Helper to clean phone numbers (extract digits only)
const cleanPhone = (phone?: string) => (phone || '').replace(/\D/g, '');

const isDirectorRole = (user: any) => {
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
};

export default function ShopSelectScreen() {
  const theme = useTheme();
  const user = useAuthStore((s) => s.user);
  const currentInstance = useAuthStore((s) => s.currentInstance);
  const logout = useAuthStore((s) => s.logout);
  const setSelectedShop = useCartStore((s) => s.setSelectedShop);

  const [searchQuery, setSearchQuery] = useState('');
  const canSwitchFreely = isDirectorRole(user);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['retailer-shops'],
    queryFn: () => retailersService.getShops({ status: 'ACTIVE' }),
  });

  const rawShops = data?.shops ?? [];

  // Filter active shops and scope to user's instance if applicable
  const availableShops = useMemo(() => {
    const active = rawShops.filter((s) => s.status === 'ACTIVE');
    const userInstId = user?.instanceId || currentInstance?.id;

    if (userInstId) {
      const instanceScoped = active.filter((s) => s.instanceId === userInstId);
      if (instanceScoped.length > 0) return instanceScoped;
    }

    return active;
  }, [rawShops, user?.instanceId, currentInstance?.id]);

  // Check if a shop is specifically managed by the current logged-in user
  const isUserShopManager = (shop: RetailerShop) => {
    const userFullNameNorm = normalize(user?.fullName);
    const userPhoneClean = cleanPhone(user?.phone);

    // 1. Phone match (check shop phone or manager phone)
    const shopPhoneClean = cleanPhone(shop.phone);
    const managerPhoneClean = cleanPhone(shop.manager?.phone);

    if (userPhoneClean.length >= 8) {
      const userLast8 = userPhoneClean.slice(-8);
      if (shopPhoneClean && shopPhoneClean.slice(-8) === userLast8) return true;
      if (managerPhoneClean && managerPhoneClean.slice(-8) === userLast8) return true;
    }

    // 2. Name match (full name match or tokens match)
    if (shop.manager) {
      const managerFullNameNorm = normalize(`${shop.manager.firstName} ${shop.manager.lastName}`);
      if (managerFullNameNorm && managerFullNameNorm === userFullNameNorm) return true;

      const managerFirst = normalize(shop.manager.firstName);
      const managerLast = normalize(shop.manager.lastName);

      if (managerFirst && userFullNameNorm.includes(managerFirst)) {
        if (!managerLast || userFullNameNorm.includes(managerLast)) {
          return true;
        }
      }
    }

    return false;
  };

  // Find exact managed shop
  const managedShop = useMemo(() => {
    return availableShops.find((s) => isUserShopManager(s));
  }, [availableShops, user]);

  // Sort shops so that the user's assigned shop appears first
  const sortedShops = useMemo(() => {
    return [...availableShops].sort((a, b) => {
      const aIsManaged = isUserShopManager(a);
      const bIsManaged = isUserShopManager(b);
      if (aIsManaged && !bIsManaged) return -1;
      if (!aIsManaged && bIsManaged) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [availableShops, user]);

  const handleSelectShop = (shop: RetailerShop) => {
    const isManaged = isUserShopManager(shop);
    if (!canSwitchFreely && !isManaged) {
      return;
    }
    console.log('[ShopSelect] Selected shop:', shop.name);
    setSelectedShop(shop);
    router.replace('/(pos)/pos');
  };

  // Auto-redirect if only 1 single shop available in branch
  useEffect(() => {
    if (isLoading || error) return;

    if (availableShops.length === 1) {
      console.log('[ShopSelect] Single shop in branch — auto-selecting:', availableShops[0].name);
      handleSelectShop(availableShops[0]);
    }
  }, [availableShops.length, isLoading, error]);

  const displayedShops = useMemo(() => {
    if (!searchQuery.trim()) return sortedShops;
    const queryNorm = normalize(searchQuery);
    return sortedShops.filter(
      (s) =>
        normalize(s.name).includes(queryNorm) ||
        normalize(s.address).includes(queryNorm) ||
        normalize(s.manager?.firstName).includes(queryNorm) ||
        normalize(s.manager?.lastName).includes(queryNorm)
    );
  }, [sortedShops, searchQuery]);

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text variant="bodyMedium" style={{ marginTop: 16, color: theme.colors.onSurfaceVariant }}>
            Chargement de vos boutiques...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.centered}>
          <Card style={[styles.errorCard, { backgroundColor: theme.colors.surface }]} elevation={2}>
            <Card.Content style={styles.errorCardContent}>
              <View style={[styles.alertIconContainer, { backgroundColor: theme.colors.errorContainer }]}>
                <MaterialCommunityIcons name="alert-circle-outline" size={44} color={theme.colors.error} />
              </View>
              <Text variant="titleLarge" style={[styles.errorTitle, { color: theme.colors.error }]}>
                Erreur de connexion
              </Text>
              <Text variant="bodyMedium" style={[styles.errorMessage, { color: theme.colors.onSurfaceVariant }]}>
                Impossible de charger les boutiques. Veuillez vérifier votre connexion internet.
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
            Bonjour, {user?.fullName} {currentInstance?.city ? `(${currentInstance.city})` : ''}
          </Text>
        </View>
      </View>

      {/* Search Bar */}
      {availableShops.length > 3 && (
        <View style={styles.searchContainer}>
          <Searchbar
            placeholder="Rechercher une boutique..."
            onChangeText={setSearchQuery}
            value={searchQuery}
            style={styles.searchBar}
            inputStyle={{ fontSize: 14 }}
          />
        </View>
      )}

      <FlatList
        data={displayedShops}
        style={{ flex: 1 }}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.centered}>
            <MaterialCommunityIcons name="store-off-outline" size={48} color={theme.colors.onSurfaceVariant} />
            <Text style={{ color: theme.colors.onSurfaceVariant, marginTop: 12 }}>
              Aucune boutique ne correspond à votre recherche.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isManaged = isUserShopManager(item);
          const isEnabled = canSwitchFreely || isManaged;

          return (
            <Card
              style={[
                styles.shopCard,
                {
                  backgroundColor: isEnabled ? theme.colors.surface : '#F1F5F9',
                  borderColor: isManaged ? theme.colors.primary : 'transparent',
                  borderWidth: isManaged ? 2 : 0,
                  opacity: isEnabled ? 1 : 0.6,
                },
              ]}
              elevation={isManaged ? 4 : isEnabled ? 2 : 0}
              onPress={() => isEnabled && handleSelectShop(item)}
            >
              <Card.Content style={styles.shopCardContent}>
                {/* Icon */}
                <View
                  style={[
                    styles.shopIcon,
                    {
                      backgroundColor: isManaged
                        ? theme.colors.primary
                        : isEnabled
                        ? theme.colors.primaryContainer
                        : '#E2E8F0',
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={isEnabled ? 'store-outline' : 'lock-outline'}
                    size={26}
                    color={isManaged ? '#fff' : isEnabled ? theme.colors.primary : '#94A3B8'}
                  />
                </View>

                {/* Info */}
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text variant="titleMedium" style={{ fontWeight: '700', flexShrink: 1, color: isEnabled ? '#1A202C' : '#64748B' }}>
                      {item.name}
                    </Text>
                    {isManaged && (
                      <Chip
                        compact
                        style={{ backgroundColor: theme.colors.primaryContainer }}
                        textStyle={{ color: theme.colors.primary, fontWeight: '700', fontSize: 10 }}
                      >
                        Votre boutique
                      </Chip>
                    )}
                    {!isEnabled && (
                      <Chip
                        compact
                        style={{ backgroundColor: '#E2E8F0' }}
                        textStyle={{ color: '#64748B', fontWeight: '600', fontSize: 9 }}
                      >
                        Non autorisé
                      </Chip>
                    )}
                  </View>

                  {item.address ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 }}>
                      <MaterialCommunityIcons name="map-marker-outline" size={14} color={theme.colors.onSurfaceVariant} />
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        {item.address}
                      </Text>
                    </View>
                  ) : null}

                  {item.manager ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                      <MaterialCommunityIcons name="account-outline" size={14} color={theme.colors.onSurfaceVariant} />
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        {item.manager.firstName} {item.manager.lastName}
                      </Text>
                    </View>
                  ) : null}

                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                    <Chip
                      compact
                      style={{ backgroundColor: theme.colors.surfaceVariant }}
                      textStyle={{ color: theme.colors.onSurfaceVariant, fontWeight: '600', fontSize: 10 }}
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

                {/* Arrow / Lock */}
                <MaterialCommunityIcons
                  name={isEnabled ? 'chevron-right' : 'lock-outline'}
                  size={24}
                  color={isEnabled ? theme.colors.onSurfaceVariant : '#CBD5E1'}
                />
              </Card.Content>
            </Card>
          );
        }}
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
  searchContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  searchBar: {
    borderRadius: 12,
    elevation: 1,
    height: 44,
  },
  logoSmall: {
    width: 44,
    height: 44,
    backgroundColor: '#fff',
    borderRadius: 22,
  },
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
  errorCard: {
    width: '100%',
    maxWidth: 450,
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
