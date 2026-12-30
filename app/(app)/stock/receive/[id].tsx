import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';

import { Screen } from '@/components/ui/screen';
import { AppHeader } from '@/components/ui/app-header';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { StatusChip } from '@/components/ui/status-chip';
import { MoneyText } from '@/components/ui/money-text';
import { SummaryRow } from '@/components/ui/summary-row';
import { InfoBanner } from '@/components/ui/info-banner';
import { FormField } from '@/components/ui/form-field';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { StickyFooter } from '@/components/ui/sticky-footer';
import { AppButton } from '@/components/ui/buttons';
import { ErrorState, LoadingState } from '@/components/ui/state-views';
import { colors, layout, radius, tones, type } from '@/lib/design/tokens';
import {
  formatDateShort,
  formatMoney,
  formatQty,
  pluralizeUnit,
  shortRef,
} from '@/lib/pos/format';
import {
  getErrorMessage,
  getPosErrorCode,
  POS_ERROR_CODES,
} from '@/lib/pos/errors';
import { PURCHASE_STATUS } from '@/lib/pos/labels';
import { fromCents, multiplyAmount, parseQuantity, toCents } from '@/lib/pos/money';
import type { ReceiptResult } from '@/lib/pos/types';
import { usePurchase } from '@/hooks/pos/queries';
import { useConfirmReceipt } from '@/hooks/pos/mutations';

export default function ReceivePurchaseScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const id = params.id;

  const purchaseQuery = usePurchase(id);
  const confirmReceipt = useConfirmReceipt();

  const [received, setReceived] = useState<Record<string, number | null>>({});
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [alreadyReceived, setAlreadyReceived] = useState(false);
  const [result, setResult] = useState<ReceiptResult | null>(null);

  const handleChangeQuantity = (itemId: string, value: number | null) => {
    setReceived((prev) => ({ ...prev, [itemId]: value }));
    if (formError) setFormError('');
  };

  const goBackToStock = () => router.dismissTo('/stock');

  if (result) {
    const purchase = result.purchase;
    const hasDiscrepancy = result.discrepancyIds.length > 0;
    const availableParts: string[] = [];
    let totalReceived = 0;
    purchase.items.forEach((item) => {
      const receivedQty = parseQuantity(item.receivedQuantity) ?? 0;
      if (receivedQty > 0) {
        totalReceived += receivedQty;
        availableParts.push(
          `${formatQty(receivedQty)} ${pluralizeUnit(item.unit, receivedQty)} de ${item.name}`,
        );
      }
    });

    return (
      <Screen
        scroll
        header={<AppHeader variant="compact" title="Réception" onBack={goBackToStock} />}
        footer={
          <StickyFooter>
            <AppButton
              label="Retour au stock"
              icon="package-variant-closed"
              onPress={goBackToStock}
            />
          </StickyFooter>
        }
      >
        <View style={styles.hero}>
          <View style={styles.successIcon}>
            <MaterialCommunityIcons name="check" size={32} color={tones.success.fg} />
          </View>
          <Text style={styles.heroTitle}>Réception enregistrée</Text>
          <Text style={styles.heroRef}>Envoi #{shortRef(purchase.id)}</Text>
          <StatusChip
            label={PURCHASE_STATUS[purchase.status].label}
            tone={PURCHASE_STATUS[purchase.status].tone}
          />
        </View>

        {hasDiscrepancy ? (
          <InfoBanner
            tone="warning"
            message="Un écart a été enregistré et signalé au Directeur Commercial."
          />
        ) : null}

        <Card style={styles.block}>
          {purchase.items.map((item, index) => {
            const discrepancy = parseQuantity(item.discrepancyQuantity) ?? 0;
            return (
              <View key={item.id}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <View style={styles.item}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <View style={styles.qtyRow}>
                    <View style={styles.qtyCol}>
                      <Text style={styles.qtyLabel}>Envoyé</Text>
                      <Text style={styles.qtyValue}>
                        {formatQty(item.dispatchedQuantity)} {item.unit}
                      </Text>
                    </View>
                    <View style={styles.qtyCol}>
                      <Text style={styles.qtyLabel}>Reçu</Text>
                      <Text style={styles.qtyValue}>
                        {formatQty(item.receivedQuantity ?? '0')} {item.unit}
                      </Text>
                    </View>
                    <View style={styles.qtyCol}>
                      <Text style={styles.qtyLabel}>Écart</Text>
                      <Text
                        style={[
                          styles.qtyValueStrong,
                          discrepancy > 0 ? styles.warningText : null,
                        ]}
                      >
                        {formatQty(discrepancy)} {item.unit}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            );
          })}
        </Card>

        <Card style={[styles.block, styles.totalsCard]}>
          <SummaryRow
            label="Total attendu"
            value={formatMoney(purchase.expectedTotal)}
          />
          <View style={styles.divider} />
          <SummaryRow
            label="Total confirmé"
            value={
              <MoneyText amount={purchase.confirmedTotal ?? '0.00'} size="md" tone="success" />
            }
            emphasis="strong"
          />
        </Card>

        {availableParts.length > 0 ? (
          <View style={styles.bannerWrap}>
            <InfoBanner
              tone="success"
              message={`${availableParts.join(', ')} ${
                totalReceived > 1 ? 'sont maintenant disponibles' : 'est maintenant disponible'
              } à la vente.`}
            />
          </View>
        ) : null}
      </Screen>
    );
  }

  if (purchaseQuery.isLoading) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Réception" />
        <LoadingState />
      </Screen>
    );
  }

  if (purchaseQuery.isError || !purchaseQuery.data) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Réception" />
        <ErrorState
          title="Envoi introuvable"
          message={getErrorMessage(
            purchaseQuery.error,
            'Cet envoi n’existe pas ou n’est plus disponible.',
          )}
          onRetry={() => purchaseQuery.refetch()}
        />
      </Screen>
    );
  }

  const purchase = purchaseQuery.data;

  if (alreadyReceived || purchase.status !== 'DISPATCHED') {
    return (
      <Screen
        scroll
        header={<AppHeader variant="compact" title="Réception" onBack={goBackToStock} />}
        footer={
          <StickyFooter>
            <AppButton
              label="Retour au stock"
              icon="package-variant-closed"
              onPress={goBackToStock}
            />
          </StickyFooter>
        }
      >
        <InfoBanner tone="info" message="Cette réception a déjà été confirmée." />
        <Card style={styles.block}>
          <View style={styles.infoHeader}>
            <Text style={styles.cardTitle}>Envoi #{shortRef(purchase.id)}</Text>
            <StatusChip
              label={PURCHASE_STATUS[purchase.status].label}
              tone={PURCHASE_STATUS[purchase.status].tone}
            />
          </View>
          <Text style={styles.caption}>
            {formatDateShort(purchase.dispatchedAt ?? purchase.createdAt)}
          </Text>
          <View style={styles.divider} />
          {purchase.items.map((item, index) => {
            const discrepancy = parseQuantity(item.discrepancyQuantity) ?? 0;
            return (
              <View key={item.id}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <View style={styles.item}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.caption}>
                    Envoyé : {formatQty(item.dispatchedQuantity)} {item.unit} · Reçu :{' '}
                    {formatQty(item.receivedQuantity ?? '0')} {item.unit}
                  </Text>
                  {discrepancy > 0 ? (
                    <Text style={styles.warningCaption}>
                      Écart : {formatQty(discrepancy)} {item.unit}
                    </Text>
                  ) : null}
                </View>
              </View>
            );
          })}
        </Card>
        <Card style={[styles.block, styles.totalsCard]}>
          <SummaryRow label="Total attendu" value={formatMoney(purchase.expectedTotal)} />
          <View style={styles.divider} />
          <SummaryRow
            label="Total confirmé"
            value={formatMoney(purchase.confirmedTotal ?? '0.00')}
          />
        </Card>
      </Screen>
    );
  }

  const lineStates = purchase.items.map((item) => {
    const dispatched = parseQuantity(item.dispatchedQuantity) ?? 0;
    const value = received[item.id] ?? null;
    const exceeds = value !== null && value > dispatched;
    const valid = value !== null && value >= 0 && value <= dispatched;
    return { item, dispatched, value, exceeds, valid };
  });
  const allValid = lineStates.length > 0 && lineStates.every((line) => line.valid);
  const confirmedCents = lineStates.reduce(
    (sum, line) =>
      sum + (line.valid ? Math.round(toCents(line.item.unitPrice) * (line.value ?? 0)) : 0),
    0,
  );
  const confirmedTotal = fromCents(confirmedCents);
  const discrepancyCents = toCents(purchase.expectedTotal) - confirmedCents;

  const handleConfirm = () => {
    setFormError('');
    if (!allValid) {
      setFormError('Saisissez une quantité valide pour chaque ligne.');
      return;
    }
    confirmReceipt.mutate(
      {
        id: purchase.id,
        input: {
          items: lineStates.map((line) => ({
            purchaseItemId: line.item.id,
            receivedQuantity: String(line.value ?? 0),
          })),
          receiptNotes: notes.trim() || undefined,
        },
      },
      {
        onSuccess: (data) => {
          setResult(data);
        },
        onError: (error) => {
          const code = getPosErrorCode(error);
          if (code === POS_ERROR_CODES.purchaseAlreadyReceived) {
            setAlreadyReceived(true);
            purchaseQuery.refetch();
            return;
          }
          setFormError(getErrorMessage(error));
        },
      },
    );
  };

  return (
    <Screen
      scroll
      header={<AppHeader variant="compact" title="Réception" />}
      footer={
        <StickyFooter>
          <View style={styles.footerTotals}>
            <View style={styles.footerRow}>
              <Text style={styles.footerLabel}>Total confirmé</Text>
              <MoneyText amount={confirmedTotal} />
            </View>
            {allValid && discrepancyCents > 0 ? (
              <View style={styles.footerRow}>
                <Text style={styles.footerLabel}>Écart total</Text>
                <MoneyText amount={fromCents(discrepancyCents)} tone="warning" />
              </View>
            ) : null}
          </View>
          <AppButton
            label="Confirmer la réception"
            icon="check"
            loading={confirmReceipt.isPending}
            disabled={!allValid}
            onPress={handleConfirm}
          />
        </StickyFooter>
      }
    >
      <View style={styles.content}>
        <Card style={styles.infoCard}>
          <View style={styles.infoHeader}>
            <Text style={styles.cardTitle}>Envoi #{shortRef(purchase.id)}</Text>
            <StatusChip
              label={PURCHASE_STATUS[purchase.status].label}
              tone={PURCHASE_STATUS[purchase.status].tone}
            />
          </View>
          <Text style={styles.caption}>
            {formatDateShort(purchase.dispatchedAt ?? purchase.createdAt)}
          </Text>
          <View style={styles.divider} />
          <SummaryRow label="Total attendu" value={formatMoney(purchase.expectedTotal)} />
        </Card>

        <View style={styles.bannerWrap}>
          <InfoBanner
            tone="info"
            message="Saisissez les quantités réellement reçues. Seules ces quantités seront vendables."
          />
        </View>

        <SectionHeader title="Quantités reçues" />
        <View style={styles.lines}>
          {lineStates.map(({ item, dispatched, value, exceeds, valid }) => {
            const chip =
              value !== null && !exceeds
                ? value === dispatched
                  ? { label: 'Conforme', tone: 'success' as const }
                  : {
                      label: `Écart : ${formatQty(dispatched - value)} ${item.unit}`,
                      tone: 'warning' as const,
                    }
                : null;
            return (
              <Card key={item.id} style={styles.lineCard}>
                <View style={styles.lineHeader}>
                  <View style={styles.lineText}>
                    <Text style={styles.lineName}>{item.name}</Text>
                    <Text style={styles.caption}>
                      Attendu : {formatQty(item.dispatchedQuantity)} {item.unit} ·{' '}
                      {formatMoney(item.unitPrice)} / {item.unit}
                    </Text>
                  </View>
                  {chip ? <StatusChip label={chip.label} tone={chip.tone} /> : null}
                </View>
                <QuantityStepper
                  value={value}
                  onChange={(next) => handleChangeQuantity(item.id, next)}
                  min={0}
                  max={dispatched}
                  unit={item.unit}
                />
                {exceeds ? (
                  <Text style={styles.lineError}>
                    La quantité reçue dépasse la quantité envoyée ({item.dispatchedQuantity}).
                  </Text>
                ) : null}
                {valid && value !== null ? (
                  <Text style={styles.caption}>
                    Total ligne :{' '}
                    <Text style={styles.lineTotal}>
                      {formatMoney(multiplyAmount(item.unitPrice, value))}
                    </Text>
                  </Text>
                ) : null}
              </Card>
            );
          })}
        </View>

        <SectionHeader title="Note" caption="Optionnel" />
        <FormField
          label="Note de réception"
          value={notes}
          onChangeText={(next) => {
            setNotes(next);
            if (formError) setFormError('');
          }}
          placeholder="Ex. : 20 sacs manquants dans le camion"
          multiline
        />

        {formError ? (
          <View style={styles.bannerWrap}>
            <InfoBanner tone="error" message={formError} />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: layout.lg,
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
  heroRef: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  infoCard: {
    gap: layout.sm,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: layout.sm,
  },
  cardTitle: {
    ...type.bodyStrong,
    color: colors.ink,
    flex: 1,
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
  bannerWrap: {
    marginTop: layout.md,
  },
  block: {
    marginTop: layout.md,
  },
  totalsCard: {
    gap: 0,
  },
  item: {
    gap: layout.xs,
    paddingVertical: layout.sm,
  },
  itemName: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  qtyRow: {
    flexDirection: 'row',
    gap: layout.md,
  },
  qtyCol: {
    flex: 1,
    gap: 2,
  },
  qtyLabel: {
    ...type.caption,
    color: colors.muted,
  },
  qtyValue: {
    ...type.body,
    color: colors.ink,
  },
  qtyValueStrong: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  warningText: {
    color: tones.warning.fg,
  },
  warningCaption: {
    ...type.caption,
    color: tones.warning.fg,
  },
  lines: {
    gap: layout.sm,
  },
  lineCard: {
    gap: layout.sm,
  },
  lineHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: layout.sm,
  },
  lineText: {
    flex: 1,
    gap: 2,
  },
  lineName: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  lineError: {
    ...type.caption,
    color: tones.error.fg,
  },
  lineTotal: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  footerTotals: {
    gap: layout.xs,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerLabel: {
    ...type.body,
    color: colors.muted,
  },
});
