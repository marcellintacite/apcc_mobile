import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';

import { Screen } from '@/components/ui/screen';
import { AppHeader } from '@/components/ui/app-header';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { StatusChip } from '@/components/ui/status-chip';
import { MoneyText } from '@/components/ui/money-text';
import { MoneyField } from '@/components/ui/money-field';
import { FormField } from '@/components/ui/form-field';
import { SummaryRow } from '@/components/ui/summary-row';
import { InfoBanner } from '@/components/ui/info-banner';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { StickyFooter } from '@/components/ui/sticky-footer';
import { AppButton } from '@/components/ui/buttons';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { colors, layout, radius, tones, type } from '@/lib/design/tokens';
import { formatBusinessDate, formatMoney } from '@/lib/pos/format';
import { getErrorMessage, getPosErrorCode, POS_ERROR_CODES } from '@/lib/pos/errors';
import { SESSION_STATUS } from '@/lib/pos/labels';
import { compareAmounts, parseAmount, subtractAmounts, toDecimalString } from '@/lib/pos/money';
import type { ClosedCashSessionSummary } from '@/lib/pos/types';
import { useCurrentCashSession } from '@/hooks/pos/queries';
import { useCloseCashSession } from '@/hooks/pos/mutations';

export default function CloseDayScreen() {
  const router = useRouter();
  const current = useCurrentCashSession();
  const closeSession = useCloseCashSession();

  const [counted, setCounted] = useState('');
  const [notes, setNotes] = useState('');
  const [countedError, setCountedError] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [result, setResult] = useState<ClosedCashSessionSummary | null>(null);
  const [alreadyClosed, setAlreadyClosed] = useState(false);

  if (current.isLoading && !result) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Clôturer la journée" />
        <LoadingState />
      </Screen>
    );
  }

  if (current.isError && !result) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Clôturer la journée" />
        <ErrorState message={getErrorMessage(current.error)} onRetry={() => current.refetch()} />
      </Screen>
    );
  }

  if (result) {
    const resultDiffTone: 'error' | 'default' | 'muted' = result.difference.startsWith('-')
      ? 'error'
      : result.difference === '0.00'
        ? 'muted'
        : 'default';
    return (
      <Screen
        scroll
        header={<AppHeader variant="compact" title="Clôturer la journée" />}
        footer={
          <StickyFooter>
            <AppButton
              label="Retour à l’accueil"
              icon="storefront-outline"
              onPress={() => router.dismissTo('/sell')}
            />
            <AppButton
              label="Voir les ventes"
              variant="secondary"
              icon="receipt-text-outline"
              onPress={() => router.push('/sales')}
            />
          </StickyFooter>
        }
      >
        <View style={styles.resultHero}>
          <View style={styles.resultIcon}>
            <MaterialCommunityIcons name="check" size={32} color={tones.success.fg} />
          </View>
          <Text style={styles.resultTitle}>Journée clôturée</Text>
          <Text style={styles.resultDate}>{formatBusinessDate(result.businessDate)}</Text>
          <StatusChip label={SESSION_STATUS.CLOSED.label} tone={SESSION_STATUS.CLOSED.tone} />
        </View>

        <Card style={styles.resultCard}>
          <SummaryRow label="Fond de caisse" value={`+ ${formatMoney(result.openingCash)}`} />
          <View style={styles.rowDivider} />
          <SummaryRow label="Total encaissé" value={`+ ${formatMoney(result.totalIn)}`} />
          <View style={styles.rowDivider} />
          <SummaryRow label="Total sorti" value={`- ${formatMoney(result.totalOut)}`} />
          <View style={styles.rowDivider} />
          <SummaryRow label="Caisse théorique" value={formatMoney(result.expectedCash)} />
          <View style={styles.rowDivider} />
          <SummaryRow label="Espèces comptées" value={formatMoney(result.closingCountedCash)} />
          <View style={styles.rowDivider} />
          <SummaryRow
            label="Écart"
            value={<MoneyText amount={result.difference} tone={resultDiffTone} />}
          />
        </Card>

        {result.difference !== '0.00' ? (
          <InfoBanner
            tone={result.difference.startsWith('-') ? 'error' : 'warning'}
            message={`Un écart de ${formatMoney(result.difference)} a été enregistré.`}
          />
        ) : null}
      </Screen>
    );
  }

  const session = current.data?.session ?? null;

  if (alreadyClosed) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Clôturer la journée" />
        <EmptyState
          icon="lock-outline"
          title="Journée déjà clôturée"
          description="Cette journée a déjà été clôturée."
          actionLabel="Voir la journée"
          onAction={() => router.dismissTo('/day')}
        />
      </Screen>
    );
  }

  if (!session) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Clôturer la journée" />
        <EmptyState
          icon="cash-register"
          title="Aucune journée ouverte"
          description="Ouvrez une journée pour pouvoir la clôturer."
          actionLabel="Voir la journée"
          onAction={() => router.dismissTo('/day')}
        />
      </Screen>
    );
  }

  const parsedCounted = parseAmount(counted);
  const countedValid = counted.trim() !== '' && parsedCounted !== null && parsedCounted >= 0;
  const diff = countedValid ? subtractAmounts(counted, session.expectedCash) : null;
  const diffCmp = countedValid ? compareAmounts(counted, session.expectedCash) : null;

  const diffTone = diffCmp === null ? null : diffCmp === 0 ? 'success' : diffCmp > 0 ? 'warning' : 'error';
  const diffMeta = diffTone ? tones[diffTone] : null;
  const diffMagnitude = diff ? (diff.startsWith('-') ? diff.slice(1) : diff) : '0.00';

  const handleOpenConfirm = () => {
    setFormError('');
    if (!counted.trim()) {
      setCountedError('Saisissez les espèces comptées en caisse (0 accepté).');
      return;
    }
    if (!countedValid) {
      setCountedError('Montant invalide.');
      return;
    }
    setCountedError(null);
    setConfirmVisible(true);
  };

  const handleConfirm = () => {
    closeSession.mutate(
      {
        id: session.id,
        input: {
          closingCountedCash: toDecimalString(counted) ?? '0.00',
          notes: notes.trim() || undefined,
        },
      },
      {
        onSuccess: (data) => {
          setConfirmVisible(false);
          setResult(data);
        },
        onError: (error) => {
          setConfirmVisible(false);
          const code = getPosErrorCode(error);
          if (code === POS_ERROR_CODES.sessionAlreadyClosed) {
            setAlreadyClosed(true);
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
      header={<AppHeader variant="compact" title="Clôturer la journée" />}
      footer={
        <StickyFooter>
          <AppButton
            label="Clôturer la journée"
            icon="lock-outline"
            onPress={handleOpenConfirm}
          />
        </StickyFooter>
      }
    >
      <Card style={styles.summaryCard}>
        <Text style={styles.caption}>Caisse théorique</Text>
        <MoneyText amount={session.expectedCash} size="lg" />
        <Pressable
          onPress={() => setShowBreakdown((value) => !value)}
          accessibilityRole="button"
          accessibilityState={{ expanded: showBreakdown }}
          style={styles.toggle}
        >
          <Text style={styles.toggleText}>
            {showBreakdown ? 'Masquer la ventilation' : 'Voir la ventilation'}
          </Text>
          <MaterialCommunityIcons
            name={showBreakdown ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={colors.brand}
          />
        </Pressable>
        {showBreakdown ? (
          <View style={styles.breakdown}>
            <View style={styles.rowDivider} />
            <SummaryRow label="Fond de caisse" value={`+ ${formatMoney(session.openingCash)}`} />
            <SummaryRow
              label="Ventes en espèces"
              value={`+ ${formatMoney(session.cashSalesTotal)}`}
            />
            <SummaryRow
              label="Remboursements en espèces"
              value={`+ ${formatMoney(session.cashRepaymentsTotal)}`}
            />
            <SummaryRow label="Dépenses" value={`- ${formatMoney(session.cashExpensesTotal)}`} />
            <SummaryRow
              label="Versements"
              value={`- ${formatMoney(session.cashRemittancesTotal)}`}
            />
            <SummaryRow label="Autres entrées" value={`+ ${formatMoney(session.otherInTotal)}`} />
            <SummaryRow label="Autres sorties" value={`- ${formatMoney(session.otherOutTotal)}`} />
          </View>
        ) : null}
      </Card>

      <SectionHeader title="Comptage" />
      <Card style={styles.formCard}>
        <MoneyField
          label="Espèces comptées en caisse"
          required
          value={counted}
          onChangeText={(value) => {
            setCounted(value);
            if (countedError) setCountedError(null);
            if (formError) setFormError('');
          }}
          error={countedError}
          helper="Comptez l’argent réellement présent dans la caisse."
        />
      </Card>

      {diff !== null && diffMeta && diffTone ? (
        <View
          style={[
            styles.diffCard,
            { backgroundColor: diffMeta.bg, borderColor: diffMeta.border },
          ]}
        >
          <MaterialCommunityIcons
            name={(diffCmp === 0 ? 'check-circle-outline' : 'alert-circle-outline') as never}
            size={22}
            color={diffMeta.fg}
          />
          <View style={styles.diffText}>
            <Text style={[styles.diffTitle, { color: diffMeta.fg }]}>
              {diffCmp === 0
                ? 'Aucun écart'
                : diffCmp && diffCmp > 0
                  ? `Excédent de ${formatMoney(diffMagnitude)}`
                  : `Manque de ${formatMoney(diffMagnitude)}`}
            </Text>
            <Text style={[styles.diffBody, { color: diffMeta.fg }]}>
              {diffCmp === 0
                ? 'La caisse est équilibrée.'
                : diffCmp && diffCmp > 0
                  ? 'Les espèces comptées dépassent la caisse théorique.'
                  : 'Les espèces comptées sont inférieures à la caisse théorique.'}
            </Text>
          </View>
        </View>
      ) : null}

      <SectionHeader title="Note" />
      <Card>
        <FormField
          label="Note de clôture"
          value={notes}
          onChangeText={setNotes}
          placeholder="Note optionnelle"
          multiline
        />
      </Card>

      <View style={styles.infoWrap}>
        <InfoBanner
          tone="info"
          message="Après la clôture, aucune vente ni paiement ne sera possible aujourd’hui."
        />
      </View>

      {formError ? (
        <View style={styles.infoWrap}>
          <InfoBanner tone="error" message={formError} />
        </View>
      ) : null}

      <ConfirmDialog
        visible={confirmVisible}
        title="Clôturer la journée ?"
        message={`Caisse théorique : ${formatMoney(session.expectedCash)}\nEspèces comptées : ${formatMoney(counted)}\nÉcart : ${formatMoney(diff ?? '0.00')}`}
        confirmLabel="Clôturer"
        loading={closeSession.isPending}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmVisible(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    gap: layout.xs,
  },
  caption: {
    ...type.caption,
    color: colors.muted,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: layout.touchTarget,
    marginTop: layout.xs,
  },
  toggleText: {
    ...type.label,
    color: colors.brand,
  },
  breakdown: {
    gap: 0,
  },
  rowDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: layout.xs,
  },
  formCard: {
    gap: layout.lg,
  },
  diffCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: layout.sm,
    borderRadius: radius.control,
    borderWidth: 1,
    paddingHorizontal: layout.md,
    paddingVertical: layout.md,
    marginTop: layout.md,
  },
  diffText: {
    flex: 1,
    gap: 2,
  },
  diffTitle: {
    ...type.bodyStrong,
  },
  diffBody: {
    ...type.caption,
  },
  infoWrap: {
    marginTop: layout.lg,
  },
  resultHero: {
    alignItems: 'center',
    gap: layout.sm,
    paddingVertical: layout.xl,
  },
  resultIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: tones.success.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTitle: {
    ...type.sectionTitle,
    fontSize: 18,
    lineHeight: 24,
    color: colors.ink,
    textAlign: 'center',
  },
  resultDate: {
    ...type.caption,
    color: colors.muted,
  },
  resultCard: {
    gap: 0,
  },
});
