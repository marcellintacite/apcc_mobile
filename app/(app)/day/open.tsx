import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';

import { Screen } from '@/components/ui/screen';
import { AppHeader } from '@/components/ui/app-header';
import { Card } from '@/components/ui/card';
import { MoneyField } from '@/components/ui/money-field';
import { FormField } from '@/components/ui/form-field';
import { InfoBanner } from '@/components/ui/info-banner';
import { StickyFooter } from '@/components/ui/sticky-footer';
import { AppButton } from '@/components/ui/buttons';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { colors, layout, radius, type } from '@/lib/design/tokens';
import { formatBusinessDate, toBusinessDate } from '@/lib/pos/format';
import { getErrorMessage, getPosErrorCode, POS_ERROR_CODES } from '@/lib/pos/errors';
import { parseAmount, toDecimalString } from '@/lib/pos/money';
import { useCurrentCashSession } from '@/hooks/pos/queries';
import { useOpenCashSession } from '@/hooks/pos/mutations';

export default function OpenDayScreen() {
  const router = useRouter();
  const current = useCurrentCashSession();
  const openSession = useOpenCashSession();
  const openedRef = useRef(false);

  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  const hasOpenSession = Boolean(current.data?.session);

  useEffect(() => {
    if (hasOpenSession && !openedRef.current) {
      router.dismissTo('/day');
    }
  }, [hasOpenSession, router]);

  if (current.isLoading) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Ouvrir la journée" />
        <LoadingState />
      </Screen>
    );
  }

  if (current.isError) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Ouvrir la journée" />
        <ErrorState message={getErrorMessage(current.error)} onRetry={() => current.refetch()} />
      </Screen>
    );
  }

  const closedToday = current.data?.lastClosedSession;
  if (closedToday) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Ouvrir la journée" />
        <EmptyState
          icon="lock-outline"
          title="Journée déjà clôturée"
          description="La journée d’aujourd’hui est déjà clôturée. Les ventes reprendront à la prochaine journée."
          actionLabel="Voir la journée"
          onAction={() => router.dismissTo('/day')}
        />
      </Screen>
    );
  }

  const validate = () => {
    if (!amount.trim()) {
      setAmountError('Saisissez le montant compté en caisse (0 accepté).');
      return false;
    }
    const parsed = parseAmount(amount);
    if (parsed === null || parsed < 0) {
      setAmountError('Montant invalide.');
      return false;
    }
    setAmountError(null);
    return true;
  };

  const handleSubmit = () => {
    setFormError('');
    if (!validate()) return;
    openSession.mutate(
      {
        openingCash: toDecimalString(amount) ?? '0.00',
        notes: notes.trim() || undefined,
      },
      {
        onSuccess: () => {
          openedRef.current = true;
          if (router.canGoBack()) router.back();
          else router.dismissTo('/day');
        },
        onError: (error) => {
          const code = getPosErrorCode(error);
          if (code === POS_ERROR_CODES.openSessionExists) {
            router.dismissTo('/day');
            return;
          }
          if (code === POS_ERROR_CODES.sessionAlreadyClosed) {
            current.refetch();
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
      header={<AppHeader variant="compact" title="Ouvrir la journée" />}
      footer={
        <StickyFooter>
          <AppButton
            label="Ouvrir la journée"
            icon="lock-open-variant-outline"
            loading={openSession.isPending}
            onPress={handleSubmit}
          />
        </StickyFooter>
      }
    >
      <View style={styles.hero}>
        <View style={styles.iconCircle}>
          <MaterialCommunityIcons name="cash-register" size={28} color={colors.brand} />
        </View>
        <Text style={styles.title}>Comptez le fond de caisse</Text>
        <Text style={styles.date}>{formatBusinessDate(toBusinessDate())}</Text>
        <Text style={styles.body}>
          Comptez l’argent réellement présent dans la caisse avant la première vente.
        </Text>
      </View>

      <Card style={styles.formCard}>
        <MoneyField
          label="Fond de caisse compté"
          required
          value={amount}
          onChangeText={(value) => {
            setAmount(value);
            if (amountError) setAmountError(null);
            if (formError) setFormError('');
          }}
          error={amountError}
          helper="0 est accepté si la caisse est vide."
        />
        <FormField
          label="Note"
          value={notes}
          onChangeText={setNotes}
          placeholder="Note optionnelle"
          multiline
        />
      </Card>

      {formError ? <InfoBanner tone="error" message={formError} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: layout.sm,
    paddingVertical: layout.xl,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: layout.xs,
  },
  title: {
    ...type.sectionTitle,
    fontSize: 18,
    lineHeight: 24,
    color: colors.ink,
    textAlign: 'center',
  },
  date: {
    ...type.caption,
    color: colors.muted,
  },
  body: {
    ...type.body,
    color: colors.muted,
    textAlign: 'center',
    marginTop: layout.xs,
  },
  formCard: {
    gap: layout.lg,
  },
});
