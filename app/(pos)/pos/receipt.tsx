import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import {
  Text,
  Button,
  Card,
  Divider,
  useTheme,
  Chip,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { salesService } from '@/services/sales.service';
import { useAuthStore } from '@/store/auth-store';
import { useCartStore } from '@/store/cart-store';
import { buildReceiptHTML, formatDate } from '@/lib/receipt-utils';
import { printSunmiReceipt } from '@/lib/sunmi-printer';


export default function ReceiptScreen() {
  const theme = useTheme();
  const { user, org, instances } = useAuthStore();
  const { saleId } = useLocalSearchParams<{ saleId: string }>();
  const { lastSale } = useCartStore();

  // Fetch Sale - using retailer endpoint
  const saleQuery = useQuery({
    queryKey: ['retailer-sale', saleId],
    queryFn: async () => {
      console.log('[Receipt] Fetching sale ID:', saleId);
      const res = await salesService.getRetailerSaleById(saleId);
      return res;
    },
    // Only fetch if we don't already have the data in memory for this ID
    enabled: !!saleId && (!lastSale || lastSale.id !== saleId),
  });

  const sale = lastSale?.id === saleId ? lastSale : saleQuery.data?.data?.retailerSale;
  const isLoading = saleQuery.isLoading && (!lastSale || lastSale.id !== saleId);


  // Find relevant instance
  const currentInstance = instances.find(i => i.id === user?.instanceId) || instances[0];

  const handlePrint = async () => {
    if (!sale) return;

    try {
      // 1. Try Sunmi Native Printing first (for V2s/V2 devices)
      const success = await printSunmiReceipt(sale, org, currentInstance, user);
      
      if (success) {
        console.log('[Receipt] Sunmi printing successful');
        return;
      }
      
      // 2. Fallback to System Print (Expo Print) if Sunmi fails or is not available
      console.log('[Receipt] Falling back to system print...');
      const html = buildReceiptHTML(sale, org, currentInstance, user);
      await Print.printAsync({ html });
    } catch (e) {
      console.error('Printing failed', e);
      // Last resort: Share as PDF
      const html = buildReceiptHTML(sale, org, currentInstance, user);
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
    }
  };

  const handleShare = async () => {
    if (!sale) return;
    const html = buildReceiptHTML(sale, org, currentInstance, user);
    const { uri } = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Partager le reçu' });
  };

  const handleNewSale = () => {
    router.replace('/(pos)/pos');
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, styles.centered, { backgroundColor: theme.colors.background }]}>
        <MaterialCommunityIcons name="receipt" size={48} color={theme.colors.primary} />
        <Text variant="bodyLarge" style={{ marginTop: 12 }}>Chargement du reçu…</Text>
      </SafeAreaView>
    );
  }

  if (!sale) {
    return (
      <SafeAreaView style={[styles.container, styles.centered, { backgroundColor: theme.colors.background }]}>
        <MaterialCommunityIcons name="alert-circle-outline" size={48} color={theme.colors.error} />
        <Text variant="titleMedium" style={{ marginTop: 12 }}>Reçu introuvable</Text>
        <Text variant="bodySmall" style={{ marginTop: 4, color: '#666' }}>ID: {saleId}</Text>
        <Button mode="contained" onPress={handleNewSale} style={{ marginTop: 24 }}>
          Retour au POS
        </Button>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Success header */}
      <View style={[styles.successHeader, { backgroundColor: theme.colors.primary }]}>
        <MaterialCommunityIcons name="check-circle" size={36} color="#FFE082" />
        <Text variant="headlineSmall" style={{ color: '#fff', fontWeight: '800', marginTop: 4 }}>
          Vente confirmée!
        </Text>
        <Text variant="bodyMedium" style={{ color: 'rgba(255,255,255,0.8)' }}>
          #{sale.referenceNumber || sale.id?.substring(0,8).toUpperCase()}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} style={{ flex: 1 }}>
        <Card style={styles.card} elevation={2}>
          <Card.Content>
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="account-outline" size={18} color={theme.colors.primary} />
              <Text variant="bodyMedium">{sale.customerName || 'Client anonyme'}</Text>
            </View>
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="store-outline" size={18} color={theme.colors.primary} />
              <Text variant="bodyMedium">{sale.retailer?.name ?? '—'}</Text>
            </View>
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="clock-outline" size={18} color={theme.colors.primary} />
              <Text variant="bodyMedium">{formatDate(sale.createdAt)}</Text>
            </View>
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="cash-multiple" size={18} color={theme.colors.primary} />
              <Text variant="bodyMedium">{sale.paymentMethod || 'CASH'}</Text>
              <Chip compact style={{ backgroundColor: '#E8F5E9', marginLeft: 8 }}>
                <Text style={{ color: '#1B5E20', fontSize: 10, fontWeight: '800' }}>PAYÉ</Text>
              </Chip>
            </View>
          </Card.Content>
        </Card>

        <Card style={styles.card} elevation={1}>
          <Card.Title title="Articles" titleStyle={{ fontWeight: '700' }} />
          <Divider />
          <Card.Content style={{ paddingVertical: 8 }}>
            {(sale.items || []).map((item: any) => (
              <View key={item.id || item.productId} style={styles.itemRow}>
                <Text variant="bodyMedium" style={{ flex: 1 }}>
                  {item.product?.name || item.productId}
                </Text>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {item.quantity} × ${parseFloat(item.unitPrice || '0').toFixed(2)}
                </Text>
                <Text
                  variant="labelLarge"
                  style={{ color: theme.colors.primary, fontWeight: '700', minWidth: 64, textAlign: 'right' }}
                >
                  ${parseFloat(item.total || '0').toFixed(2)}
                </Text>
              </View>
            ))}

            <Divider style={{ marginVertical: 12, backgroundColor: '#eee' }} />
            <View style={styles.itemRow}>
              <Text variant="titleMedium" style={{ flex: 1, fontWeight: '800' }}>
                TOTAL (USD)
              </Text>
              <Text
                variant="titleLarge"
                style={{ color: theme.colors.primary, fontWeight: '900' }}
              >
                ${parseFloat(sale.total || '0').toFixed(2)}
              </Text>
            </View>
          </Card.Content>
        </Card>

        <View style={styles.actions}>
          <Button
            mode="contained"
            icon="printer"
            onPress={handlePrint}
            style={[styles.btn, { backgroundColor: theme.colors.primary }]}
            contentStyle={{ paddingVertical: 8 }}
            labelStyle={{ fontWeight: '800', fontSize: 16 }}
          >
            Imprimer le reçu
          </Button>
          <Button
            mode="outlined"
            icon="share-variant-outline"
            onPress={handleShare}
            style={[styles.btn, { borderColor: theme.colors.primary }]}
            contentStyle={{ paddingVertical: 8 }}
            labelStyle={{ fontWeight: '600' }}
          >
            Partager PDF
          </Button>
          <Button
            mode="text"
            icon="plus-circle-outline"
            onPress={handleNewSale}
            style={styles.btn}
            labelStyle={{ color: '#666' }}
          >
            Nouvelle vente
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { justifyContent: 'center', alignItems: 'center', padding: 20 },
  successHeader: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 4,
  },
  scroll: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { borderRadius: 16, backgroundColor: '#fff' },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  actions: { gap: 12, marginTop: 12 },
  btn: { borderRadius: 12 },
});
