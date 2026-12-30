import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';

import { Screen } from '@/components/ui/screen';
import { AppHeader } from '@/components/ui/app-header';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { MoneyText } from '@/components/ui/money-text';
import { MoneyField } from '@/components/ui/money-field';
import { FormField } from '@/components/ui/form-field';
import { InfoBanner } from '@/components/ui/info-banner';
import { SelectionSheet } from '@/components/ui/selection-sheet';
import { StickyFooter } from '@/components/ui/sticky-footer';
import { AppButton } from '@/components/ui/buttons';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { colors, layout, radius, type } from '@/lib/design/tokens';
import { formatMoney } from '@/lib/pos/format';
import { getErrorMessage, getPosErrorCode, POS_ERROR_CODES } from '@/lib/pos/errors';
import {
  PAYMENT_METHOD_ICON,
  PAYMENT_METHOD_LABEL,
  PAYMENT_METHOD_OPTIONS,
} from '@/lib/pos/labels';
import { parseAmount, toCents, toDecimalString } from '@/lib/pos/money';
import type { PaymentMethod } from '@/lib/pos/types';
import { useCurrentCashSession, useCustomer } from '@/hooks/pos/queries';
import { useRecordCustomerPayment } from '@/hooks/pos/mutations';

export default function PaymentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const id = params.id;
  const customer = useCustomer(id);
  const current = useCurrentCashSession();
  const recordPayment = useRecordCustomerPayment();

  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [methodSheetVisible, setMethodSheetVisible] = useState(false);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  if (customer.isLoading || current.isLoading) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Remboursement" />
        <LoadingState />
      </Screen>
    );
  }

  if (customer.isError || !customer.data) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Remboursement" />
        <ErrorState
          message={getErrorMessage(customer.error, 'Client introuvable.')}
          onRetry={() => customer.refetch()}
        />
      </Screen>
    );
  }

  const detail = customer.data;
  const balanceCents = toCents(detail.outstandingBalance);
  const hasOpenSession = Boolean(current.data?.session);

  if (balanceCents <= 0) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Remboursement" />
        <EmptyState
          icon="check-circle-outline"
          title="Aucun solde à recouvrer"
          description="Ce client n’a plus de solde dû."
          actionLabel="Retour au client"
          onAction={() => router.dismissTo(`/customers/${detail.id}`)}
        />
      </Screen>
    );
  }

  const validate = () => {
    if (!amount.trim()) {
      setAmountError('Saisissez le montant.');
      return false;
    }
    const parsed = parseAmount(amount);
    if (parsed === null || parsed <= 0) {
      setAmountError('Le montant doit être supérieur à 0.');
      return false;
    }
    if (Math.round(parsed * 100) > balanceCents) {
      setAmountError(
        `Le montant dépasse le solde dû (${formatMoney(detail.outstandingBalance, detail.currency)}).`,
      );
      return false;
    }
    setAmountError(null);
    return true;
  };

  const handleSubmit = () => {
    setFormError('');
    if (!hasOpenSession || !validate()) return;
    recordPayment.mutate(
      {
        customerId: detail.id,
        input: {
          amount: toDecimalString(amount) ?? '0.00',
          method,
          reference: reference.trim() || undefined,
          notes: notes.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          router.dismissTo(`/customers/${detail.id}?paid=1`);
        },
        onError: (error) => {
          const code = getPosErrorCode(error);
          if (code === POS_ERROR_CODES.paymentExceedsOutstanding) {
            setAmountError(getErrorMessage(error));
            return;
          }
          if (code === POS_ERROR_CODES.noOpenSession || code === POS_ERROR_CODES.sessionClosed) {
            current.refetch();
            return;
          }
          setFormError(getErrorMessage(error));
        },
      },
    );
  };

  const fillFullBalance = () => {
    setAmount(detail.outstandingBalance.replace('.', ','));
    if (amountError) setAmountError(null);
  };

  return (
    <Screen
      scroll
      header={<AppHeader variant="compact" title="Remboursement" />}
      footer={
        <StickyFooter>
          <AppButton
            label="Enregistrer le paiement"
            icon="cash-plus"
            loading={recordPayment.isPending}
            disabled={!hasOpenSession}
            onPress={handleSubmit}
          />
        </StickyFooter>
      }
    >
      {!hasOpenSession ? (
        <View style={styles.bannerWrap}>
          <InfoBanner
            tone="warning"
            message="Ouvrez la journée pour encaisser un paiement."
            actionLabel="Ouvrir la journée"
            onAction={() => router.push('/day/open')}
          />
        </View>
      ) : null}

      <Card style={styles.customerCard}>
        <View style={styles.customerText}>
          <Text style={styles.customerName}>{detail.name}</Text>
          <Text style={styles.caption}>Solde dû</Text>
        </View>
        <MoneyText
          amount={detail.outstandingBalance}
          currency={detail.currency}
          size="lg"
        />
      </Card>

      <SectionHeader title="Montant" />
      <Card style={styles.formCard}>
        <MoneyField
          label="Montant"
          required
          value={amount}
          onChangeText={(value) => {
            setAmount(value);
            if (amountError) setAmountError(null);
            if (formError) setFormError('');
          }}
          error={amountError}
          helper={`Solde dû : ${formatMoney(detail.outstandingBalance, detail.currency)}`}
        />
        <AppButton
          label="Tout le solde"
          variant="text"
          onPress={fillFullBalance}
          fullWidth={false}
        />
      </Card>

      <SectionHeader title="Méthode de paiement" />
      <Card style={styles.formCard}>
        <Pressable
          onPress={() => setMethodSheetVisible(true)}
          accessibilityRole="button"
          accessibilityLabel={`Méthode de paiement : ${PAYMENT_METHOD_LABEL[method]}`}
          style={({ pressed }) => [styles.methodRow, pressed && styles.methodRowPressed]}
        >
          <View style={styles.methodIcon}>
            <MaterialCommunityIcons
              name={PAYMENT_METHOD_ICON[method] as never}
              size={20}
              color={colors.brand}
            />
          </View>
          <View style={styles.methodText}>
            <Text style={styles.caption}>Méthode</Text>
            <Text style={styles.methodValue}>{PAYMENT_METHOD_LABEL[method]}</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color={colors.borderStrong} />
        </Pressable>
        {method !== 'CASH' ? (
          <Text style={styles.caption}>Seul l’espèce entre dans la caisse du jour.</Text>
        ) : null}
      </Card>

      <SectionHeader title="Détails" />
      <Card style={styles.formCard}>
        <FormField
          label="Référence"
          value={reference}
          onChangeText={setReference}
          placeholder="Référence (optionnel)"
        />
        <FormField
          label="Note"
          value={notes}
          onChangeText={setNotes}
          placeholder="Note (optionnel)"
          multiline
        />
      </Card>

      {formError ? <InfoBanner tone="error" message={formError} /> : null}

      <SelectionSheet<PaymentMethod>
        visible={methodSheetVisible}
        onDismiss={() => setMethodSheetVisible(false)}
        title="Méthode de paiement"
        options={PAYMENT_METHOD_OPTIONS}
        selected={method}
        onSelect={setMethod}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  bannerWrap: {
    marginBottom: layout.md,
  },
  customerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: layout.md,
  },
  customerText: {
    flex: 1,
    gap: 2,
  },
  customerName: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  caption: {
    ...type.caption,
    color: colors.muted,
  },
  formCard: {
    gap: layout.md,
  },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.md,
    minHeight: layout.touchTarget + 12,
    borderRadius: radius.control,
  },
  methodRowPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  methodIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodText: {
    flex: 1,
    gap: 2,
  },
  methodValue: {
    ...type.bodyStrong,
    color: colors.ink,
  },
});
