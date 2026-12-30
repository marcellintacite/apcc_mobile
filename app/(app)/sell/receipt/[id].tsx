import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { IconButton, Snackbar, Text } from 'react-native-paper';

import { Screen } from '@/components/ui/screen';
import { AppHeader } from '@/components/ui/app-header';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { StatusChip } from '@/components/ui/status-chip';
import { MoneyText } from '@/components/ui/money-text';
import { SummaryRow } from '@/components/ui/summary-row';
import { StickyFooter } from '@/components/ui/sticky-footer';
import { AppButton } from '@/components/ui/buttons';
import { ErrorState, LoadingState } from '@/components/ui/state-views';
import { colors, layout, radius, tones, type } from '@/lib/design/tokens';
import { COMPANY_IDENTITY } from '@/lib/pos/company';
import { formatDateTime, formatMoney, formatQty } from '@/lib/pos/format';
import { getErrorMessage } from '@/lib/pos/errors';
import { PAYMENT_STATUS, SALE_METHOD_LABEL } from '@/lib/pos/labels';
import { printSaleReceiptPdf, shareSaleReceiptPdf, type ReceiptMeta } from '@/lib/pos/receipt';
import { printSunmiReceipt } from '@/lib/sunmi-printer';
import { usePosContext, useSale } from '@/hooks/pos/queries';
import { useCartStore } from '@/store/cart-store';

export default function ReceiptScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; from?: string }>();
  const id = params.id;
  const from = params.from;

  const lastSale = useCartStore((state) => state.lastSale);
  const saleQuery = useSale(id);
  const context = usePosContext();

  const [printing, setPrinting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [snackMessage, setSnackMessage] = useState('');

  const cachedSale = lastSale && lastSale.id === id ? lastSale : null;
  const sale = cachedSale ?? saleQuery.data ?? null;

  if (!sale) {
    if (saleQuery.isLoading) {
      return (
        <Screen padded>
          <AppHeader variant="compact" title="Reçu" />
          <LoadingState />
        </Screen>
      );
    }
    return (
      <Screen padded>
        <AppHeader
          variant="compact"
          title="Reçu"
          onBack={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/sell');
          }}
        />
        <ErrorState
          title="Reçu introuvable"
          message={getErrorMessage(
            saleQuery.error,
            'Ce reçu n’existe pas ou n’est plus disponible.',
          )}
          onRetry={() => saleQuery.refetch()}
        />
        <AppButton
          label="Retour aux ventes"
          variant="secondary"
          onPress={() => router.dismissTo('/sell')}
        />
      </Screen>
    );
  }

  const meta: ReceiptMeta | null = context.data
    ? { shop: context.data.shop, vendeurName: context.data.vendeur.fullName }
    : null;

  const remainingCents = Math.round(Number(sale.remainingBalance) * 100) || 0;

  const handlePrint = async () => {
    if (!meta) return;
    setPrinting(true);
    try {
      const printed = await printSunmiReceipt(sale, meta);
      if (!printed) {
        await printSaleReceiptPdf(sale, meta);
      }
    } catch {
      setSnackMessage('Impression impossible. Réessayez.');
    } finally {
      setPrinting(false);
    }
  };

  const handleShare = async () => {
    if (!meta) return;
    setSharing(true);
    try {
      await shareSaleReceiptPdf(sale, meta);
    } catch {
      setSnackMessage('Partage impossible. Réessayez.');
    } finally {
      setSharing(false);
    }
  };

  return (
    <View style={styles.root}>
      <Screen
        scroll
        header={
          from === 'sale' ? (
            <View style={styles.closeHeader}>
              <Text style={styles.closeTitle}>Reçu de vente</Text>
              <IconButton
                icon="close"
                size={24}
                iconColor={colors.ink}
                onPress={() => router.dismissTo('/sell')}
                accessibilityLabel="Fermer"
                style={styles.closeButton}
              />
            </View>
          ) : (
            <AppHeader variant="compact" title="Reçu" />
          )
        }
        footer={
          <StickyFooter>
            <AppButton
              label="Imprimer le reçu"
              icon="printer-outline"
              loading={printing}
              disabled={!meta || sharing}
              onPress={handlePrint}
            />
            <View style={styles.footerRow}>
              <AppButton
                label="Partager"
                accessibilityLabel="Partager en PDF"
                variant="secondary"
                icon="share-variant-outline"
                loading={sharing}
                disabled={!meta || printing}
                onPress={handleShare}
                style={styles.footerButton}
              />
              <AppButton
                label="Nouvelle vente"
                variant="secondary"
                disabled={printing || sharing}
                onPress={() => router.dismissTo('/sell')}
                style={styles.footerButton}
              />
            </View>
          </StickyFooter>
        }
      >
        <View style={styles.hero}>
          <View style={styles.successIcon}>
            <MaterialCommunityIcons name="check" size={32} color={tones.success.fg} />
          </View>
          <Text style={styles.heroTitle}>Vente enregistrée</Text>
          <Text style={styles.reference}>{sale.reference}</Text>
          <StatusChip
            label={PAYMENT_STATUS[sale.paymentStatus].label}
            tone={PAYMENT_STATUS[sale.paymentStatus].tone}
          />
        </View>

        <Card style={styles.infoCard}>
          {meta ? (
            <>
              <Text style={styles.shopName}>{meta.shop.name}</Text>
              {meta.shop.address ? <Text style={styles.caption}>{meta.shop.address}</Text> : null}
              {meta.shop.phone ? <Text style={styles.caption}>{meta.shop.phone}</Text> : null}
              <Text style={styles.caption}>
                {COMPANY_IDENTITY.name} · RCCM {COMPANY_IDENTITY.rccm}
              </Text>
              <Text style={styles.caption}>
                ID.NAT {COMPANY_IDENTITY.idNat} · N° Impôt {COMPANY_IDENTITY.taxNumber}
              </Text>
              <Text style={styles.caption}>{COMPANY_IDENTITY.website}</Text>
              <View style={styles.divider} />
            </>
          ) : null}
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Date</Text>
            <Text style={styles.metaValue}>{formatDateTime(sale.createdAt)}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Vendeur</Text>
            <Text style={styles.metaValue}>{meta?.vendeurName ?? '—'}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Client</Text>
            <Text style={styles.metaValue}>{sale.customer?.name ?? 'Anonyme'}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Méthode</Text>
            <Text style={styles.metaValue}>{SALE_METHOD_LABEL[sale.paymentMethod]}</Text>
          </View>
          {sale.notes ? (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Note</Text>
              <Text style={styles.metaValue}>{sale.notes}</Text>
            </View>
          ) : null}
        </Card>

        <SectionHeader title="Articles" />
        <Card style={styles.itemsCard}>
          {sale.items.map((item, index) => (
            <View key={`${item.productId}-${index}`}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <View style={styles.itemRow}>
                <View style={styles.itemText}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.caption}>
                    {formatQty(item.quantity)} × {formatMoney(item.unitPrice, sale.currency)}
                  </Text>
                  {item.listPrice && item.listPrice !== item.unitPrice ? (
                    <Text style={styles.caption}>
                      Prix modifié · catalogue {formatMoney(item.listPrice, sale.currency)}
                    </Text>
                  ) : null}
                </View>
                <MoneyText amount={item.total} currency={sale.currency} />
              </View>
            </View>
          ))}
        </Card>

        <Card style={styles.totalsCard}>
          <SummaryRow
            label="Total"
            value={formatMoney(sale.total, sale.currency)}
            emphasis="strong"
          />
          <View style={styles.divider} />
          <SummaryRow label="Payé" value={formatMoney(sale.paidAmount, sale.currency)} />
          {remainingCents > 0 ? (
            <>
              <View style={styles.divider} />
              <SummaryRow
                label="Reste à crédit"
                value={formatMoney(sale.remainingBalance, sale.currency)}
              />
            </>
          ) : null}
        </Card>

        {sale.paymentMethod === 'CREDIT' && sale.customer ? (
          <View style={styles.customerLink}>
            <AppButton
              label="Voir le client"
              variant="text"
              icon="account-outline"
              onPress={() => router.push(`/customers/${sale.customer!.id}`)}
              fullWidth={false}
            />
          </View>
        ) : null}
      </Screen>

      <Snackbar
        visible={Boolean(snackMessage)}
        onDismiss={() => setSnackMessage('')}
        duration={3000}
        style={styles.snackbar}
      >
        {snackMessage}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  closeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 52,
  },
  closeTitle: {
    ...type.sectionTitle,
    color: colors.ink,
  },
  closeButton: {
    marginRight: -8,
  },
  footerRow: {
    flexDirection: 'row',
    gap: layout.sm,
  },
  footerButton: {
    flex: 1,
  },
  hero: {
    alignItems: 'center',
    gap: layout.sm,
    paddingVertical: layout.xl,
  },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: tones.success.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    ...type.sectionTitle,
    fontSize: 18,
    lineHeight: 24,
    color: colors.ink,
    textAlign: 'center',
  },
  reference: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  infoCard: {
    gap: layout.sm,
  },
  shopName: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  caption: {
    ...type.caption,
    color: colors.muted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: layout.xs,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: layout.md,
  },
  metaLabel: {
    ...type.body,
    color: colors.muted,
  },
  metaValue: {
    ...type.bodyStrong,
    color: colors.ink,
    flex: 1,
    textAlign: 'right',
  },
  itemsCard: {
    gap: 0,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: layout.md,
    paddingVertical: layout.sm,
  },
  itemText: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  totalsCard: {
    gap: 0,
    marginTop: layout.md,
  },
  customerLink: {
    alignItems: 'center',
    marginTop: layout.sm,
  },
  snackbar: {
    backgroundColor: colors.ink,
  },
});
