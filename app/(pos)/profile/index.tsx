import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import {
  Text,
  Button,
  Card,
  Avatar,
  Divider,
  useTheme,
  List,
  ActivityIndicator,
  Chip,
} from 'react-native-paper';

import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { useAuthStore } from '@/store/auth-store';
import { useCartStore } from '@/store/cart-store';
import { authService } from '@/services/auth.service';

export default function ProfileScreen() {
  const theme = useTheme();
  const { user, logout, permissions, isLoading, currentInstance } = useAuthStore();
  const selectedShop = useCartStore((s) => s.selectedShop);

  if (isLoading || !user) {
    return (
      <SafeAreaView style={[styles.container, styles.centered, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </SafeAreaView>
    );
  }

  const handleLogout = async () => {
    try {
      await authService.logout();
    } finally {
      await logout();
      router.replace('/(auth)/login');
    }
  };

  const handleChangeShop = () => {
    useCartStore.getState().setSelectedShop(null);
    router.replace('/shop-select');
  };

  const initials = (user.fullName ?? 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);


  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.colors.primary }]}>
        <Text variant="titleLarge" style={{ color: '#fff', fontWeight: '700' }}>
          Mon Profil
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} style={{ flex: 1 }}>
        {/* Avatar + name */}
        <Card style={styles.card} elevation={2}>
          <Card.Content style={styles.avatarSection}>
            <Avatar.Text
              size={80}
              label={initials}
              style={{ backgroundColor: theme.colors.primary }}
              labelStyle={{ color: '#fff', fontWeight: '800', fontSize: 32 }}
            />
            <View style={{ marginTop: 12, alignItems: 'center' }}>
              <Text variant="headlineSmall" style={{ fontWeight: '800', textAlign: 'center' }}>
                {user?.fullName}
              </Text>
              <Text variant="bodyLarge" style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center', marginTop: 4 }}>
                {user?.email}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                {user?.roles?.map((r) => (
                  <Chip key={r.id} style={{ backgroundColor: theme.colors.primaryContainer }}>
                    <Text variant="labelMedium" style={{ color: theme.colors.primary, fontWeight: '700' }}>
                      {r.name}
                    </Text>
                  </Chip>
                ))}
              </View>
            </View>
          </Card.Content>
        </Card>

        <Divider style={{ marginVertical: 8, backgroundColor: 'transparent' }} />

        {/* Selected Shop Info */}
        <Card style={styles.card} elevation={2}>
          <List.Section>
            <List.Subheader style={{ fontWeight: '700', color: theme.colors.primary }}>
              Boutique active (Point de Vente)
            </List.Subheader>
            <List.Item
              title={selectedShop?.name || 'Aucune boutique sélectionnée'}
              description={selectedShop?.address || 'Appuyez pour choisir un point de vente'}
              left={(props) => <List.Icon {...props} icon="store" color={theme.colors.primary} />}
              right={(props) => (
                <Button mode="outlined" onPress={handleChangeShop} style={{ alignSelf: 'center' }} compact>
                  Changer
                </Button>
              )}
              titleStyle={{ fontWeight: '700' }}
            />
            {currentInstance && (
              <>
                <Divider horizontalInset />
                <List.Item
                  title={`Succursale: ${currentInstance.city}`}
                  description={currentInstance.organization?.name || 'APCC'}
                  left={(props) => <List.Icon {...props} icon="office-building" color={theme.colors.onSurfaceVariant} />}
                />
              </>
            )}
          </List.Section>
        </Card>

        <Divider style={{ marginVertical: 8, backgroundColor: 'transparent' }} />

        {/* Logout */}
        <Button
          mode="contained"
          icon="logout"
          onPress={handleLogout}
          buttonColor={theme.colors.error}
          textColor="#fff"
          style={styles.logoutBtn}
          contentStyle={{ paddingVertical: 10 }}
          labelStyle={{ fontWeight: '800', fontSize: 16 }}
        >
          Se déconnecter
        </Button>

        <Text variant="bodySmall" style={styles.footer}>
          APCC Mobile POS v1.0 — {new Date().getFullYear()}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  scroll: { padding: 16, gap: 12 },
  card: { borderRadius: 16 },
  avatarSection: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  logoutBtn: {
    borderRadius: 14,
    marginTop: 4,
  },
  footer: {
    textAlign: 'center',
    opacity: 0.4,
    marginTop: 8,
  },
});
