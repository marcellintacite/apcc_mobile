import { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';

import { Screen } from '@/components/ui/screen';
import { AppHeader } from '@/components/ui/app-header';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { MoneyField } from '@/components/ui/money-field';
import { FormField } from '@/components/ui/form-field';
import { MoneyText } from '@/components/ui/money-text';
import { InfoBanner } from '@/components/ui/info-banner';
import { StickyFooter } from '@/components/ui/sticky-footer';
import { AppButton } from '@/components/ui/buttons';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { CustomerPickerSheet } from '@/components/pos/customer-picker-sheet';
import { colors, layout, radius, tones, type } from '@/lib/design/tokens';
import { formatMoney } from '@/lib/pos/format';
import { getErrorMessage, getPosErrorCode, POS_ERROR_CODES } from '@/lib/pos/errors';
import { createRequestKey } from '@/lib/pos/ids';
import { fromCents, parseAmount, toCents } from '@/lib/pos/money';
import { queryKeys } from '@/lib/pos/query-keys';
import type { SalePaymentMethod } from '@/lib/pos/types';
import { useCurrentCashSession } from '@/hooks/pos/queries';
import { useCreateSale } from '@/hooks/pos/mutations';
import { selectCartTotal, useCartStore } from '@/store/cart-store';

export default function CheckoutScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const current = useCurrentCashSession();
  const createSale = useCreateSale();

  const lines = useCartStore((state) => state.lines);
  const total = useCartStore(selectCartTotal);
  const paymentMethod = useCartStore((state) => state.paymentMethod);
  const customerId = useCartStore((state) => state.customerId);
  const customerName = useCartStore((state) => state.customerName);
  const initialPayment = useCartStore((state) => state.initialPayment);
  const notes = useCartStore((state) => state.notes);
  const setPaymentMethod = useCartStore((state) => state.setPaymentMethod);
  const setCustomer = useCartStore((state) => state.setCustomer);
  const setInitialPayment = useCartStore((state) => state.setInitialPayment);
  const setNotes = useCartStore((state) => state.setNotes);
  const setLastSale = useCartStore((state) => state.setLastSale);
  const clear = useCartStore((state) => state.clear);

  const [pickerVisible, setPickerVisible] = useState(false);
  const [showNotes, setShowNotes] = useState(notes.length > 0);
  const [guestCustomerName, setGuestCustomerName] = useState('Anonyme');
  const [customerError, setCustomerError] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [sessionError, setSessionError] = useState(false);
  const [stockError, setStockError] = useState<string | null>(null);
  const requestIdRef = useRef<string>(createRequestKey());

  if (current.isLoading) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Encaissement" />
        <LoadingState />
      </Screen>
    );
  }

  if (current.isError) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Encaissement" />
        <ErrorState message={getErrorMessage(current.error)} onRetry={() => current.refetch()} />
      </Screen>
    );
  }

  if (lines.length === 0 && !createSale.isSuccess) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Encaissement" />
        <EmptyState
          icon="cart-off"
          title="Votre panier est vide"
          description="Ajoutez des produits pour encaisser une vente."
          actionLabel="Retour aux produits"
          onAction={() => router.dismissTo('/sell')}
        />
      </Screen>
    );
  }

  const hasOpenSession = Boolean(current.data?.session);
  const cartCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const overriddenCount = lines.filter((line) => line.unitPrice !== line.listPrice).length;
  const totalCents = toCents(total);
  const parsedInitial = parseAmount(initialPayment);
  const initialCents =
    parsedInitial !== null && parsedInitial > 0 ? Math.round(parsedInitial * 100) : 0;
  const remaining = fromCents(Math.max(0, totalCents - initialCents));

  const validate = () => {
    let ok = true;
    if (paymentMethod === 'CREDIT') {
      if (!customerId) {
        setCustomerError('Sélectionnez un client pour une vente à crédit.');
        ok = false;
      }
      if (initialPayment.trim()) {
        if (parsedInitial === null || parsedInitial < 0) {
          setPaymentError('Montant invalide.');
          ok = false;
        } else if (Math.round(parsedInitial * 100) > totalCents) {
          setPaymentError('L’acompte ne peut pas dépasser le total de la vente.');
          ok = false;
        }
      }
    }
    return ok;
  };

  const handleSubmit = () => {
    setFormError('');
    setSessionError(false);
    setStockError(null);
    if (!hasOpenSession) return;
    if (!validate()) return;
    const initial =
      paymentMethod === 'CREDIT' && parsedInitial !== null && initialCents > 0
        ? fromCents(initialCents)
        : undefined;
    const customerName =
      paymentMethod === 'CASH' ? guestCustomerName.trim() || 'Anonyme' : undefined;
    createSale.mutate(
      {
        items: lines.map((line) => ({
          productId: line.productId,
          quantity: line.quantity,
          ...(line.unitPrice !== line.listPrice ? { unitPrice: line.unitPrice } : {}),
        })),
        paymentMethod,
        customerId: paymentMethod === 'CREDIT' ? (customerId ?? undefined) : undefined,
        customerName,
        initialPaymentAmount: initial,
        notes: notes.trim() || undefined,
        clientRequestId: requestIdRef.current,
      },
      {
        onSuccess: (sale) => {
          setLastSale(sale);
          clear();
          router.replace(`/sell/receipt/${sale.id}?from=sale`);
        },
        onError: (error) => {
          requestIdRef.current = createRequestKey();
          const code = getPosErrorCode(error);
          if (
            code === POS_ERROR_CODES.noOpenSession ||
            code === POS_ERROR_CODES.sessionClosed
          ) {
            setSessionError(true);
            current.refetch();
            return;
          }
          if (
            code === POS_ERROR_CODES.insufficientStock ||
            code === POS_ERROR_CODES.productNotInDepotStock
          ) {
            setStockError(getErrorMessage(error));
            queryClient.invalidateQueries({ queryKey: queryKeys.allStock });
            return;
          }
          if (code === POS_ERROR_CODES.customerRequiredForCredit) {
            setCustomerError('Sélectionnez un client pour une vente à crédit.');
            return;
          }
          if (code === POS_ERROR_CODES.initialPaymentExceedsTotal) {
            setPaymentError('L’acompte ne peut pas dépasser le total de la vente.');
            return;
          }
          setFormError(getErrorMessage(error));
        },
      },
    );
  };

  const handleChangeMethod = (method: SalePaymentMethod) => {
    setPaymentMethod(method);
    setCustomerError(null);
    setPaymentError(null);
    setFormError('');
  };

  const pickerSheet = (
    <CustomerPickerSheet
      visible={pickerVisible}
      onDismiss={() => setPickerVisible(false)}
      selectedCustomerId={customerId}
      onSelect={(customer) => {
        setCustomer(customer.id, customer.name);
        setCustomerError(null);
      }}
    />
  );

  if (lines.length === 0 && createSale.isSuccess) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Encaissement" />
        <LoadingState />
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      header={<AppHeader variant="compact" title="Encaissement" />}
      footer={
        <StickyFooter>
          <View style={styles.footerTotal}>
            <Text style={styles.footerLabel}>Total</Text>
            <MoneyText amount={total} size="lg" />
          </View>
          <AppButton
            label={
              paymentMethod === 'CASH'
                ? `Encaisser ${formatMoney(total)}`
                : 'Valider la vente à crédit'
            }
            icon={paymentMethod === 'CASH' ? 'cash-register' : 'credit-card-outline'}
            loading={createSale.isPending}
            disabled={!hasOpenSession}
            onPress={handleSubmit}
          />
        </StickyFooter>
      }
    >
      {!hasOpenSession || sessionError ? (
        <View style={styles.bannerWrap}>
          <InfoBanner
            tone="warning"
            message={
              hasOpenSession
                ? 'La journée est clôturée. Ouvrez une journée pour vendre.'
                : 'Ouvrez la journée pour enregistrer une vente.'
            }
            actionLabel="Ouvrir la journée"
            onAction={() => router.push('/day/open')}
          />
        </View>
      ) : null}

      {stockError ? (
        <View style={styles.bannerWrap}>
          <InfoBanner
            tone="error"
            message={stockError}
            actionLabel="Retour au panier"
            onAction={() => router.back()}
          />
        </View>
      ) : null}

      <Card style={styles.recapCard}>
        <View style={styles.recapRow}>
          <View style={styles.recapText}>
            <Text style={styles.recapCount}>
              {cartCount} article{cartCount > 1 ? 's' : ''}
            </Text>
            <Text style={styles.caption}>
              Total du panier
              {overriddenCount > 0
                ? ` · ${overriddenCount} prix modifié${overriddenCount > 1 ? 's' : ''}`
                : ''}
            </Text>
          </View>
          <MoneyText amount={total} size="lg" />
        </View>
        <View style={styles.divider} />
        <AppButton
          label="Modifier le panier"
          variant="text"
          icon="cart-outline"
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.dismissTo('/sell');
          }}
          fullWidth={false}
        />
      </Card>

      <SectionHeader title="Paiement" />
      <SegmentedControl<SalePaymentMethod>
        options={[
          { label: 'Cash', value: 'CASH' },
          { label: 'Crédit', value: 'CREDIT' },
        ]}
        value={paymentMethod}
        onChange={handleChangeMethod}
      />

      {paymentMethod === 'CASH' ? (
        <Card style={styles.cashCard}>
          <FormField
            label="Nom du client"
            value={guestCustomerName}
            onChangeText={(value) => {
              setGuestCustomerName(value);
              if (formError) setFormError('');
            }}
            placeholder="Anonyme"
            helper="Champ libre. Par défaut « Anonyme » sur le reçu."
            maxLength={80}
            returnKeyType="done"
          />
        </Card>
      ) : (
        <>
          <Card style={styles.creditCard}>
            <Pressable
              onPress={() => setPickerVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={
                customerName ? `Client : ${customerName}` : 'Sélectionner un client'
              }
              style={({ pressed }) => [styles.customerRow, pressed && styles.customerPressed]}
            >
              <View style={styles.customerIcon}>
                <MaterialCommunityIcons name="account-outline" size={20} color={colors.brand} />
              </View>
              <View style={styles.customerText}>
                <Text style={styles.fieldLabel}>Client *</Text>
                <Text
                  style={[styles.customerValue, !customerName && styles.customerPlaceholder]}
                  numberOfLines={1}
                >
                  {customerName ?? 'Sélectionner un client'}
                </Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={22}
                color={colors.borderStrong}
              />
            </Pressable>
            {customerError ? (
              <View style={styles.errorRow}>
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={14}
                  color={tones.error.fg}
                />
                <Text style={styles.errorText}>{customerError}</Text>
              </View>
            ) : null}

            <View style={styles.divider} />

            <MoneyField
              label="Acompte encaissé aujourd’hui (optionnel)"
              value={initialPayment}
              onChangeText={(value) => {
                setInitialPayment(value);
                if (paymentError) setPaymentError(null);
                if (formError) setFormError('');
              }}
              error={paymentError}
              helper="Laissez vide si aucun montant n’est encaissé maintenant."
            />

            {!paymentError ? (
              <View style={styles.remainingRow}>
                <Text style={styles.remainingLabel}>Reste à crédit</Text>
                <MoneyText amount={remaining} size="md" />
              </View>
            ) : null}
          </Card>

          <View style={styles.bannerWrap}>
            <InfoBanner
              tone="info"
              message="La vente à crédit ajoute le solde au compte du client. Le stock est déduit immédiatement."
            />
          </View>
        </>
      )}

      <View style={styles.noteWrap}>
        <AppButton
          label={showNotes ? 'Masquer la note' : 'Ajouter une note'}
          variant="text"
          icon={showNotes ? 'chevron-up' : 'note-text-outline'}
          onPress={() => setShowNotes((value) => !value)}
          fullWidth={false}
        />
        {showNotes ? (
          <FormField
            label="Note"
            value={notes}
            onChangeText={setNotes}
            placeholder="Note sur la vente (optionnel)"
            multiline
          />
        ) : null}
      </View>

      {formError ? (
        <View style={styles.bannerWrap}>
          <InfoBanner tone="error" message={formError} />
        </View>
      ) : null}

      {pickerSheet}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bannerWrap: {
    marginBottom: layout.md,
  },
  recapCard: {
    gap: layout.xs,
    marginTop: layout.sm,
  },
  recapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: layout.md,
  },
  recapText: {
    gap: 2,
  },
  recapCount: {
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
    marginVertical: layout.md,
  },
  cashCard: {
    marginTop: layout.md,
  },
  creditCard: {
    gap: 0,
    marginTop: layout.md,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.md,
    minHeight: layout.touchTarget + 12,
    borderRadius: radius.control,
  },
  customerPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  customerIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerText: {
    flex: 1,
    gap: 2,
  },
  fieldLabel: {
    ...type.label,
    color: colors.ink,
  },
  customerValue: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  customerPlaceholder: {
    ...type.body,
    color: colors.muted,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: layout.sm,
  },
  errorText: {
    ...type.caption,
    color: tones.error.fg,
    flex: 1,
  },
  remainingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: layout.md,
    marginTop: layout.md,
    paddingTop: layout.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  remainingLabel: {
    ...type.body,
    color: colors.muted,
    flex: 1,
  },
  noteWrap: {
    marginTop: layout.lg,
    gap: layout.sm,
  },
  footerTotal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: layout.md,
    marginBottom: layout.xs,
  },
  footerLabel: {
    ...type.sectionTitle,
    color: colors.ink,
  },
});
