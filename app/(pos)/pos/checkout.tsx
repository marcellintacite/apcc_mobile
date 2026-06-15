import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, Pressable } from 'react-native';
import {
  Text,
  Button,
  Divider,
  useTheme,
  SegmentedButtons,
  Snackbar,
  Portal,
  Dialog,
  TextInput,
  IconButton,
  Surface,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import NetInfo from '@react-native-community/netinfo';

import { salesService } from '@/services/sales.service';
import { useCartStore } from '@/store/cart-store';
import { useOfflineStore } from '@/store/offline-store';
import type { PaymentMethod, CartItem } from '@/lib/types';

const PAYMENT_OPTIONS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'MOBILE_MONEY', label: 'Mobile' },
  { value: 'BANK_TRANSFER', label: 'Banque' },
  { value: 'CHECK', label: 'Chèque' },
];

export default function CheckoutScreen() {
  const theme = useTheme();
  const cart = useCartStore();
  const offlineStore = useOfflineStore();
  const [snackbar, setSnackbar] = useState('');
  
  // Edit item state
  const [editingItem, setEditingItem] = useState<CartItem | null>(null);
  const [editQty, setEditQty] = useState('');
  const [editPrice, setEditPrice] = useState('');

  const mutation = useMutation({
    mutationFn: async () => {
      const state = await NetInfo.fetch();
      
      const payload = {
        retailerId: cart.selectedShop!.id,
        customerName: cart.clientName ?? 'Client anonyme',
        items: cart.items.map((i) => ({
          productId: i.product.id,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        })),
        paymentMethod: cart.paymentMethod as PaymentMethod,
        notes: cart.notes || undefined,
      };

      if (!state.isConnected) {
        // Offline flow
        const offlineId = offlineStore.addToQueue(payload);
        
        // Return a mock response that matches what logic expects
        return {
          data: {
            retailerSale: {
              ...payload,
              id: offlineId,
              createdAt: new Date().toISOString(),
              retailer: cart.selectedShop,
              isOffline: true, // Special flag for UI
            }
          }
        };
      }

      // Online flow
      return salesService.createRetailerSale(payload);
    },
    onSuccess: (res: any) => {
      const sale = res.data.retailerSale;
      // Store locally for immediate receipt display
      cart.setLastSale(sale);
      
      // Navigate to receipt
      router.replace({
        pathname: '/(pos)/pos/receipt',
        params: { saleId: sale.id },
      });
      cart.clear();
      
      if (sale.isOffline) {
        setSnackbar('Vente enregistrée hors ligne - En attente de synchro');
      }
    },
    onError: (e: any) => {
      setSnackbar(e.message ?? 'Erreur lors de la création de la vente.');
    },
  });

  const goSelectClient = () => {
    router.push('/(pos)/pos/client-select');
  };

  const handleEditItem = (item: CartItem) => {
    setEditingItem(item);
    setEditQty(String(item.quantity));
    setEditPrice(String(item.unitPrice));
  };

  const saveEdit = () => {
    if (!editingItem) return;
    const qty = parseInt(editQty, 10);
    const price = parseFloat(editPrice);
    
    if (isNaN(qty) || qty <= 0) {
      setSnackbar('Quantité invalide');
      return;
    }
    if (isNaN(price) || price < 0) {
      setSnackbar('Prix invalide');
      return;
    }

    cart.updateQuantity(editingItem.product.id, qty);
    cart.updateUnitPrice(editingItem.product.id, price);
    setEditingItem(null);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* --- HEADER --- */}
      <View style={styles.header}>
        <IconButton 
          icon="chevron-left" 
          size={28} 
          onPress={() => router.back()} 
          iconColor="#1a1a1a"
        />
        <Text variant="titleLarge" style={styles.headerTitle}>Confirmation</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
        {/* --- CLIENT --- */}
        <Pressable onPress={goSelectClient}>
          <Surface style={styles.sectionCard} elevation={0}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIconBg}>
                <MaterialCommunityIcons name="account-search-outline" size={24} color={theme.colors.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text variant="labelLarge" style={styles.sectionLabel}>Client</Text>
                <Text variant="titleMedium" style={styles.sectionValue}>
                  {cart.clientName || 'Sélectionner un client'}
                </Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color="#999" />
            </View>
          </Surface>
        </Pressable>

        {/* --- ITEMS --- */}
        <Surface style={styles.sectionCard} elevation={0}>
          <View style={[styles.sectionHeader, { marginBottom: 12 }]}>
            <View style={[styles.sectionIconBg, { backgroundColor: '#E1F5FE' }]}>
              <MaterialCommunityIcons name="format-list-bulleted" size={24} color="#0288D1" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text variant="labelLarge" style={{ color: '#666' }}>Articles</Text>
              <Text variant="titleMedium" style={{ fontWeight: '700' }}>{cart.itemCount} article(s)</Text>
            </View>
          </View>
          
          <View style={styles.itemsList}>
            {cart.items.map((item, index) => (
              <React.Fragment key={item.product.id}>
                {index > 0 && <Divider style={styles.divider} />}
                <Pressable 
                  style={({ pressed }) => [styles.itemRow, pressed && { backgroundColor: '#f5f5f5' }]}
                  onPress={() => handleEditItem(item)}
                >
                  <View style={styles.itemMain}>
                    <Text variant="titleMedium" numberOfLines={1} style={styles.itemName}>
                      {item.product.name}
                    </Text>
                    <View style={styles.itemDetails}>
                      <View style={styles.qtyBadge}>
                        <Text style={styles.qtyText}>{item.quantity} {item.product.unit}</Text>
                      </View>
                      <Text style={styles.priceEach}>× ${item.unitPrice.toFixed(2)}</Text>
                    </View>
                  </View>
                  <View style={styles.itemTotal}>
                    <Text variant="titleMedium" style={styles.totalValue}>
                      ${(item.quantity * item.unitPrice).toFixed(2)}
                    </Text>
                    <MaterialCommunityIcons name="pencil-outline" size={14} color="#999" />
                  </View>
                </Pressable>
              </React.Fragment>
            ))}
          </View>
        </Surface>

        {/* --- PAYMENT --- */}
        <Surface style={styles.sectionCard} elevation={0}>
          <View style={[styles.sectionHeader, { marginBottom: 16 }]}>
            <View style={[styles.sectionIconBg, { backgroundColor: '#FFF3E0' }]}>
              <MaterialCommunityIcons name="cash-multiple" size={24} color="#EF6C00" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text variant="labelLarge" style={{ color: '#666' }}>Mode de paiement</Text>
            </View>
          </View>
          <SegmentedButtons
            value={cart.paymentMethod}
            onValueChange={(v) => cart.setPaymentMethod(v as any)}
            buttons={PAYMENT_OPTIONS}
            style={styles.segmented}
            theme={{ colors: { secondaryContainer: theme.colors.primaryContainer } }}
          />
        </Surface>

        {/* --- NOTES --- */}
        <TextInput
          label="Notes (Optionnel)"
          value={cart.notes}
          onChangeText={cart.setNotes ?? (() => {})}
          mode="outlined"
          multiline
          numberOfLines={2}
          style={styles.notesInput}
          outlineStyle={styles.notesOutline}
        />
      </ScrollView>

      {/* --- FOOTER --- */}
      <Surface style={styles.footer} elevation={4}>
        <View style={styles.totalRow}>
          <Text variant="bodyMedium" style={{ color: '#666' }}>Montant total</Text>
          <Text variant="headlineMedium" style={styles.grandTotal}>
            ${cart.total.toFixed(2)}
          </Text>
        </View>
        <Button
          mode="contained"
          onPress={() => mutation.mutate()}
          loading={mutation.isPending}
          disabled={!cart.clientId || cart.items.length === 0 || mutation.isPending}
          style={styles.confirmBtn}
          contentStyle={styles.confirmBtnContent}
          labelStyle={styles.confirmBtnLabel}
        >
          Confirmer Vente
        </Button>
      </Surface>

      {/* --- EDIT DIALOG --- */}
      <Portal>
        <Dialog visible={!!editingItem} onDismiss={() => setEditingItem(null)} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>{"Modifier l'article"}</Dialog.Title>
          <Dialog.Content style={{ gap: 16 }}>
            <Text variant="bodyLarge" style={{ fontWeight: '700', marginBottom: 4 }}>
              {editingItem?.product.name}
            </Text>
            <TextInput
              label="Quantité"
              value={editQty}
              onChangeText={setEditQty}
              keyboardType="numeric"
              mode="outlined"
              outlineStyle={styles.inputOutline}
              left={<TextInput.Icon icon="numeric" />}
            />
            <TextInput
              label="Prix unitaire ($)"
              value={editPrice}
              onChangeText={setEditPrice}
              keyboardType="decimal-pad"
              mode="outlined"
              outlineStyle={styles.inputOutline}
              left={<TextInput.Icon icon="format-list-numbered" />}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setEditingItem(null)} textColor="#666">Annuler</Button>
            <Button mode="contained" onPress={saveEdit} style={{ borderRadius: 8 }}>Mettre à jour</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar
        visible={!!snackbar}
        onDismiss={() => setSnackbar('')}
        action={{ label: 'OK', onPress: () => setSnackbar('') }}
        style={{ marginBottom: 100 }}
      >
        {snackbar}
      </Snackbar>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  headerTitle: {
    fontWeight: '800',
    color: '#1a1a1a',
    letterSpacing: -0.5,
  },
  scroll: {
    padding: 20,
    gap: 16,
    paddingBottom: 220, // Increased to ensure Notes are fully visible
  },
  sectionCard: {
    padding: 16,
    borderRadius: 24,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#f0f0f0',
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionIconBg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionLabel: {
    color: '#666',
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontSize: 10,
    fontWeight: '700',
  },
  sectionValue: {
    fontWeight: '800',
    color: '#1a1a1a',
  },
  itemsList: {
    marginTop: 4,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: 12,
  },
  itemMain: {
    flex: 1,
  },
  itemName: {
    fontWeight: '700',
    color: '#1a1a1a',
    fontSize: 15,
  },
  itemDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 8,
  },
  qtyBadge: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  qtyText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#444',
  },
  priceEach: {
    fontSize: 12,
    color: '#888',
  },
  itemTotal: {
    alignItems: 'flex-end',
    gap: 2,
  },
  totalValue: {
    fontWeight: '800',
    color: '#1a1a1a',
  },
  divider: {
    height: 1,
    backgroundColor: '#f5f5f5',
  },
  segmented: {
    borderRadius: 12,
  },
  notesInput: {
    backgroundColor: '#FFF',
  },
  notesOutline: {
    borderRadius: 16,
    borderColor: '#f0f0f0',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 24,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: '#FFF',
    elevation: 4,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  grandTotal: {
    fontWeight: '900',
    color: '#1a1a1a',
    letterSpacing: -1,
  },
  confirmBtn: {
    borderRadius: 20,
  },
  confirmBtnContent: {
    height: 56,
  },
  confirmBtnLabel: {
    fontSize: 18,
    fontWeight: '800',
  },
  dialog: {
    borderRadius: 24,
    backgroundColor: '#FFF',
  },
  dialogTitle: {
    textAlign: 'center',
    fontWeight: '800',
  },
  inputOutline: {
    borderRadius: 12,
  },
});
