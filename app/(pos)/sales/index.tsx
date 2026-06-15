import React, { useState } from 'react';
import { View, FlatList, StyleSheet, RefreshControl } from 'react-native';
import {
  Text,
  Button,
  Card,
  Chip,
  ActivityIndicator,
  useTheme,
  Divider,
  Searchbar,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { salesService } from '@/services/sales.service';
import { useCartStore } from '@/store/cart-store';
import type { SaleStatus } from '@/lib/types';

const STATUS_COLORS: Record<SaleStatus, string> = {
  INITIATED: '#1565C0',
  APPROVED: '#2E7D32',
  DELIVERED: '#00695C',
  CANCELLED: '#B71C1C',
};

const STATUS_BG: Record<SaleStatus, string> = {
  INITIATED: '#E3F2FD',
  APPROVED: '#E8F5E9',
  DELIVERED: '#E0F2F1',
  CANCELLED: '#FFEBEE',
};

const PAYMENT_COLORS: Record<string, string> = {
  PENDING: '#E65100',
  PARTIAL: '#F57F17',
  PAID: '#2E7D32',
};

function SaleCard({ sale }: { sale: any }) {
  const theme = useTheme();
  // Safe parsing for decimals returned as strings
  const total = parseFloat(String(sale.total || '0'));
  
  return (
    <Card
      style={[styles.saleCard, { backgroundColor: theme.colors.surface }]}
      elevation={1}
      onPress={() => router.push({ pathname: '/(pos)/pos/receipt', params: { saleId: sale.id } })}
    >
      <Card.Content style={styles.saleCardContent}>
        <View style={styles.saleRow}>
          <Text variant="titleSmall" style={{ fontWeight: '700', flex: 1 }}>
            {sale.referenceNumber || sale.id?.substring(0, 8).toUpperCase()}
          </Text>
          <Text
            variant="titleMedium"
            style={{ color: theme.colors.primary, fontWeight: '800' }}
          >
            ${total.toFixed(2)}
          </Text>
        </View>

        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
          {sale.customerName || sale.client?.name || 'Client anonyme'} ·{' '}
          {new Date(sale.createdAt).toLocaleDateString('fr-CD', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })}
        </Text>

        <View style={styles.chips}>
          <Chip
            compact
            style={{ backgroundColor: STATUS_BG[sale.status as SaleStatus] || '#eee' }}
            textStyle={{ color: STATUS_COLORS[sale.status as SaleStatus] || '#555', fontWeight: '700', fontSize: 10 }}
          >
            {sale.status || 'INITIATED'}
          </Chip>
          <Chip
            compact
            style={{ backgroundColor: '#FFF8E1' }}
            textStyle={{ color: PAYMENT_COLORS[sale.paymentStatus] ?? '#555', fontWeight: '700', fontSize: 10 }}
          >
            {sale.paymentStatus || 'PAID'}
          </Chip>
          <Chip compact style={{ backgroundColor: theme.colors.surfaceVariant }} textStyle={{ fontSize: 10 }}>
            {sale.paymentMethod || 'CASH'}
          </Chip>
        </View>
      </Card.Content>
    </Card>
  );
}

export default function SalesListScreen() {
  const theme = useTheme();
  const [statusFilter, setStatusFilter] = useState<string>('');
  const { selectedShop } = useCartStore();

  const { data, isLoading, isRefetching, refetch, error } = useQuery({
    queryKey: ['sales', selectedShop?.id, statusFilter],
    queryFn: async () => {
      if (selectedShop) {
        return salesService.listRetailerSales({
          retailerId: selectedShop.id,
          limit: 50,
          page: 1,
        }) as any;
      }
      return salesService.list({
        limit: 50,
        page: 1,
        status: statusFilter || undefined,
      }) as any;
    },
  });

  const sales = data?.data?.sales ?? [];
  const pagination = data?.data?.pagination;
  const totalCount = pagination?.total ?? 0;

  const STATUS_FILTERS = [
    { value: '', label: 'Toutes' },
    { value: 'INITIATED', label: 'Initiées' },
    { value: 'APPROVED', label: 'Approuvées' },
    { value: 'DELIVERED', label: 'Livrées' },
    { value: 'CANCELLED', label: 'Annulées' },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.colors.primary }]}>
        <Text variant="titleLarge" style={{ color: '#fff', fontWeight: '700' }}>
          Mes Ventes
        </Text>
        <Text variant="bodySmall" style={{ color: 'rgba(255,255,255,0.75)' }}>
          {totalCount} ventes
        </Text>
      </View>


      {/* Filter chips */}
      <View style={styles.filterRow}>
        <FlatList
          data={STATUS_FILTERS}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(f) => f.value}
          contentContainerStyle={{ gap: 8, padding: 12 }}
          renderItem={({ item }) => (
            <Chip
              mode={statusFilter === item.value ? 'flat' : 'outlined'}
              selected={statusFilter === item.value}
              onPress={() => setStatusFilter(item.value)}
              selectedColor={theme.colors.primary}
              style={
                statusFilter === item.value
                  ? { backgroundColor: theme.colors.primaryContainer }
                  : {}
              }
            >
              {item.label}
            </Chip>
          )}
        />
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={{ color: theme.colors.error }}>Erreur de chargement.</Text>
          <Button onPress={() => refetch()} style={{ marginTop: 8 }}>Réessayer</Button>
        </View>
      ) : (
        <FlatList
          data={sales}
          keyExtractor={(s) => s.id}
          contentContainerStyle={{ padding: 12, gap: 10 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={theme.colors.primary}
            />
          }
          renderItem={({ item }) => <SaleCard sale={item} />}
          style={{ flex: 1 }}
          ListEmptyComponent={
            <View style={styles.centered}>
              <MaterialCommunityIcons name="receipt-outline" size={48} color={theme.colors.onSurfaceVariant} />
              <Text style={{ color: theme.colors.onSurfaceVariant, marginTop: 8 }}>
                Aucune vente trouvée.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  filterRow: {},
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    minHeight: 200,
  },
  saleCard: {
    borderRadius: 12,
  },
  saleCardContent: { gap: 4 },
  saleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
});
