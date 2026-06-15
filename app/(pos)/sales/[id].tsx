import React, { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import {
  Text,
  Button,
  Card,
  Chip,
  Divider,
  useTheme,
  ActivityIndicator,
  Dialog,
  Portal,
  TextInput,
  Snackbar,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { salesService } from '@/services/sales.service';
import { useAuthStore } from '@/store/auth-store';
import { buildReceiptHTML } from '@/lib/receipt-utils';


function parseFloatSafe(val: any): number {
  return parseFloat(String(val || '0'));
}

function formatDate(d: string) {
  try {
    return new Date(d).toLocaleString('fr-CD', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  } catch { return d; }
}

export default function SaleDetailScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const hasPermission = useAuthStore((s) => s.hasPermission);

  const [cancelDialog, setCancelDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [payDialog, setPayDialog] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('CASH');
  const [snackbar, setSnackbar] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['sale', id],
    queryFn: () => salesService.getById(id),
    enabled: !!id,
  });

  const sale = data?.data?.sale;

  const cancelMutation = useMutation({
    mutationFn: () => salesService.cancel(id, cancelReason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sale', id] });
      qc.invalidateQueries({ queryKey: ['sales'] });
      setCancelDialog(false);
      setSnackbar('Vente annulée.');
    },
    onError: (e: any) => setSnackbar(e.message ?? 'Erreur annulation.'),
  });

  const approveMutation = useMutation({
    mutationFn: () => salesService.approve(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sale', id] });
      qc.invalidateQueries({ queryKey: ['sales'] });
      setSnackbar('Vente approuvée.');
    },
    onError: (e: any) => setSnackbar(e.message ?? 'Erreur approbation.'),
  });

  const payMutation = useMutation({
    mutationFn: () =>
      salesService.recordPayment(id, {
        amount: parseFloat(payAmount),
        paymentMethod: payMethod,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sale', id] });
      setPayDialog(false);
      setSnackbar('Paiement enregistré.');
    },
    onError: (e: any) => setSnackbar(e.message ?? 'Erreur paiement.'),
  });

  const { user, org, instances } = useAuthStore();
  const currentInstance = instances.find(i => i.id === user?.instanceId) || instances[0];

  const handlePrint = async () => {
    if (!sale) return;
    const html = buildReceiptHTML(sale, org, currentInstance, sale.createdBy || user);
    try {
      await Print.printAsync({ html });
    } catch {
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, styles.centered, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </SafeAreaView>
    );
  }

  if (!sale) {
    return (
      <SafeAreaView style={[styles.container, styles.centered, { backgroundColor: theme.colors.background }]}>
        <Text>Vente introuvable.</Text>
        <Button onPress={() => router.back()}>Retour</Button>
      </SafeAreaView>
    );
  }

  const canCancel = hasPermission('commercial:sales:cancel') && sale.status !== 'CANCELLED';
  const canApprove = hasPermission('commercial:sales:approve') && sale.status === 'INITIATED';
  const canPay = sale.paymentStatus !== 'PAID';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.colors.primary }]}>
        <Button icon="arrow-left" mode="text" textColor="#fff" onPress={() => router.back()}>
          Ventes
        </Button>
        <Text variant="titleMedium" style={{ color: '#fff', fontWeight: '700' }}>
          {sale.referenceNumber}
        </Text>
        <View style={{ width: 80 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} style={{ flex: 1 }}>
        {/* Summary card */}
        <Card style={styles.card} elevation={1}>
          <Card.Content style={{ gap: 8 }}>
            <View style={styles.row}>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>Client</Text>
              <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                {sale.customerName || sale.client?.name || 'Client anonyme'}
              </Text>
            </View>
            <View style={styles.row}>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>Date</Text>
              <Text variant="bodyMedium">{formatDate(sale.createdAt)}</Text>
            </View>
            <View style={styles.row}>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>Vendeur</Text>
              <Text variant="bodyMedium">{sale.createdBy?.fullName || '—'}</Text>
            </View>
            <Divider />
            <View style={styles.row}>
              <Chip compact>{sale.status}</Chip>
              <Chip compact>{sale.paymentStatus}</Chip>
              <Chip compact>{sale.paymentMethod}</Chip>
            </View>
          </Card.Content>
        </Card>

        {/* Items */}
        <Card style={styles.card} elevation={1}>
          <Card.Title title="Articles" />
          <Divider />
          <Card.Content style={{ paddingVertical: 8 }}>
            {sale.items.map((item: any) => (
              <View key={item.id} style={styles.itemRow}>
                <Text variant="bodyMedium" style={{ flex: 1 }}>{item.product?.name ?? item.productId}</Text>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  {item.quantity} × ${parseFloatSafe(item.unitPrice).toFixed(2)}
                </Text>
                <Text variant="labelLarge" style={{ color: theme.colors.primary, fontWeight: '700', minWidth: 64, textAlign: 'right' }}>
                  ${parseFloatSafe(item.total).toFixed(2)}
                </Text>
              </View>
            ))}
            <Divider style={{ marginVertical: 8 }} />
            <View style={styles.itemRow}>
              <Text variant="titleMedium" style={{ flex: 1, fontWeight: '700' }}>TOTAL</Text>
              <Text variant="titleLarge" style={{ color: theme.colors.primary, fontWeight: '800' }}>
                ${parseFloatSafe(sale.total).toFixed(2)}
              </Text>
            </View>
            <View style={styles.itemRow}>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>Payé</Text>
              <Text variant="bodyMedium" style={{ color: '#2E7D32', fontWeight: '600' }}>
                ${parseFloatSafe(sale.paidAmount).toFixed(2)}
              </Text>
            </View>
            <View style={styles.itemRow}>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>Reste</Text>
              <Text variant="bodyMedium" style={{ color: theme.colors.error, fontWeight: '600' }}>
                ${(parseFloatSafe(sale.total) - parseFloatSafe(sale.paidAmount)).toFixed(2)}
              </Text>
            </View>
          </Card.Content>
        </Card>

        {/* Actions */}
        <View style={styles.actions}>
          <Button mode="outlined" icon="printer" onPress={handlePrint} style={styles.actionBtn}>
            Imprimer
          </Button>
          {canPay && (
            <Button mode="contained" icon="cash-plus" onPress={() => setPayDialog(true)} style={styles.actionBtn}>
              Paiement
            </Button>
          )}
          {canApprove && (
            <Button
              mode="contained"
              icon="check"
              onPress={() => approveMutation.mutate()}
              loading={approveMutation.isPending}
              style={[styles.actionBtn, { backgroundColor: '#2E7D32' }]}
            >
              Approuver
            </Button>
          )}
          {canCancel && (
            <Button
              mode="outlined"
              icon="cancel"
              textColor={theme.colors.error}
              onPress={() => setCancelDialog(true)}
              style={styles.actionBtn}
            >
              Annuler
            </Button>
          )}
        </View>
      </ScrollView>

      {/* Cancel dialog */}
      <Portal>
        <Dialog visible={cancelDialog} onDismiss={() => setCancelDialog(false)}>
          <Dialog.Title>Annuler la vente</Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="Motif d'annulation"
              value={cancelReason}
              onChangeText={setCancelReason}
              mode="outlined"
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setCancelDialog(false)}>Ne pas annuler</Button>
            <Button
              mode="contained"
              buttonColor={theme.colors.error}
              onPress={() => cancelMutation.mutate()}
              loading={cancelMutation.isPending}
            >
              Confirmer
            </Button>
          </Dialog.Actions>
        </Dialog>

        {/* Payment dialog */}
        <Dialog visible={payDialog} onDismiss={() => setPayDialog(false)}>
          <Dialog.Title>Enregistrer un paiement</Dialog.Title>
          <Dialog.Content style={{ gap: 8 }}>
            <TextInput
              label="Montant (USD)"
              value={payAmount}
              onChangeText={setPayAmount}
              keyboardType="decimal-pad"
              mode="outlined"
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setPayDialog(false)}>Annuler</Button>
            <Button
              mode="contained"
              onPress={() => payMutation.mutate()}
              loading={payMutation.isPending}
              disabled={!payAmount || isNaN(parseFloat(payAmount))}
            >
              Enregistrer
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={!!snackbar} onDismiss={() => setSnackbar('')} duration={3000}>
        {snackbar}
      </Snackbar>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  scroll: { padding: 16, gap: 12 },
  card: { borderRadius: 16 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  actions: { gap: 8 },
  actionBtn: { borderRadius: 12 },
});
