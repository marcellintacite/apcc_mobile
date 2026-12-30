import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { Screen } from '@/components/ui/screen';
import { AppHeader } from '@/components/ui/app-header';
import { RowCard } from '@/components/ui/row-card';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { StatusChip } from '@/components/ui/status-chip';
import { MoneyText } from '@/components/ui/money-text';
import { SummaryRow } from '@/components/ui/summary-row';
import { ListRow } from '@/components/ui/list-row';
import { SkeletonList } from '@/components/ui/skeleton';
import { ErrorState, EmptyState } from '@/components/ui/state-views';
import { InfoBanner } from '@/components/ui/info-banner';
import { StickyFooter } from '@/components/ui/sticky-footer';
import { AppButton } from '@/components/ui/buttons';
import { colors, layout, type } from '@/lib/design/tokens';
import { formatBusinessDate, formatMoney, formatTime } from '@/lib/pos/format';
import { getErrorMessage } from '@/lib/pos/errors';
import { MOVEMENT_TYPE_ICON, MOVEMENT_TYPE_LABEL, SESSION_STATUS } from '@/lib/pos/labels';
import type { CashMovement } from '@/lib/pos/types';
import { useCurrentCashSession, useCashSessionDetail } from '@/hooks/pos/queries';

const dayHeader = <AppHeader variant="compact" title="Journée" />;

export default function DayScreen() {
  const router = useRouter();
  const current = useCurrentCashSession();
  const openSession = current.data?.session ?? null;
  const lastClosed = current.data?.lastClosedSession ?? null;
  const detail = useCashSessionDetail(openSession?.id);

  if (current.isLoading) {
    return (
      <Screen header={dayHeader}>
        <SkeletonList rows={4} />
      </Screen>
    );
  }

  if (current.isError) {
    return (
      <Screen header={dayHeader}>
        <ErrorState message={getErrorMessage(current.error)} onRetry={() => current.refetch()} />
      </Screen>
    );
  }

  if (!openSession) {
    const closedToday = lastClosed;

    if (closedToday) {
      const diff = closedToday.difference;
      const diffTone: 'error' | 'default' | 'muted' = diff.startsWith('-')
        ? 'error'
        : diff === '0.00'
          ? 'muted'
          : 'default';
      return (
        <Screen
          scroll
          header={dayHeader}
          footer={
            <StickyFooter>
              <AppButton
                label="Voir l’historique des ventes"
                variant="secondary"
                icon="receipt-text-outline"
                onPress={() => router.push('/sales')}
              />
            </StickyFooter>
          }
        >
          <Card style={styles.cardStack}>
            <View style={styles.summaryTop}>
              <View style={styles.summaryText}>
                <Text style={styles.date}>{formatBusinessDate(closedToday.businessDate)}</Text>
                <Text style={styles.caption}>
                  Clôturée à {formatTime(closedToday.closedAt)}
                </Text>
              </View>
              <StatusChip label={SESSION_STATUS.CLOSED.label} tone={SESSION_STATUS.CLOSED.tone} />
            </View>
            <View style={styles.rowDivider} />
            <SummaryRow
              label="Fond de caisse"
              value={`+ ${formatMoney(closedToday.openingCash)}`}
            />
            <SummaryRow label="Total encaissé" value={`+ ${formatMoney(closedToday.totalIn)}`} />
            <SummaryRow label="Total sorti" value={`- ${formatMoney(closedToday.totalOut)}`} />
            <SummaryRow
              label="Caisse théorique"
              value={formatMoney(closedToday.expectedCash)}
            />
            <View style={styles.rowDivider} />
            <SummaryRow
              label="Espèces comptées"
              value={formatMoney(closedToday.closingCountedCash)}
            />
            <SummaryRow
              label="Écart"
              value={<MoneyText amount={closedToday.difference} tone={diffTone} />}
            />
          </Card>
          {diff !== '0.00' ? (
            <InfoBanner
              tone={diff.startsWith('-') ? 'error' : 'warning'}
              message={`Un écart de ${formatMoney(diff)} a été enregistré à la clôture.`}
            />
          ) : null}
          <Text style={styles.closedNote}>
            Les ventes reprendront à la prochaine journée.
          </Text>
        </Screen>
      );
    }

    return (
      <Screen header={dayHeader}>
        <EmptyState
          icon="cash-register"
          title="Ouvrez la journée"
          description="Aucune journée n’est ouverte pour aujourd’hui. Comptez le fond de caisse pour commencer à vendre."
          actionLabel="Ouvrir la journée"
          onAction={() => router.push('/day/open')}
        />
      </Screen>
    );
  }

  const session = detail.data?.session ?? openSession;
  const movements = detail.data?.movements ?? [];

  const movementsHeader = (
    <>
      <Card style={styles.cardStack}>
        <View style={styles.summaryTop}>
          <View style={styles.summaryText}>
            <Text style={styles.date}>{formatBusinessDate(session.businessDate)}</Text>
            <Text style={styles.caption}>Ouverte à {formatTime(session.openedAt)}</Text>
          </View>
          <StatusChip label={SESSION_STATUS.OPEN.label} tone={SESSION_STATUS.OPEN.tone} />
        </View>
        <View style={styles.rowDivider} />
        <Text style={styles.caption}>Caisse théorique</Text>
        <MoneyText amount={session.expectedCash} size="lg" />
      </Card>

      <SectionHeader title="Ventilation" />
      <Card style={styles.ventilation}>
        <SummaryRow label="Fond de caisse" value={`+ ${formatMoney(session.openingCash)}`} />
        <View style={styles.rowDivider} />
        <SummaryRow
          label="Ventes en espèces"
          value={`+ ${formatMoney(session.cashSalesTotal)}`}
        />
        <View style={styles.rowDivider} />
        <SummaryRow
          label="Remboursements en espèces"
          value={`+ ${formatMoney(session.cashRepaymentsTotal)}`}
        />
        <View style={styles.rowDivider} />
        <SummaryRow label="Dépenses" value={`- ${formatMoney(session.cashExpensesTotal)}`} />
        <View style={styles.rowDivider} />
        <SummaryRow label="Versements" value={`- ${formatMoney(session.cashRemittancesTotal)}`} />
        <View style={styles.rowDivider} />
        <SummaryRow label="Autres entrées" value={`+ ${formatMoney(session.otherInTotal)}`} />
        <View style={styles.rowDivider} />
        <SummaryRow label="Autres sorties" value={`- ${formatMoney(session.otherOutTotal)}`} />
        <View style={styles.rowDivider} />
        <SummaryRow
          label="Caisse théorique"
          value={formatMoney(session.expectedCash)}
          emphasis="strong"
        />
      </Card>

      <SectionHeader
        title="Mouvements"
        actionLabel="Ajouter"
        onAction={() => router.push('/day/movement-new')}
      />
    </>
  );

  const movementsEmpty = detail.isLoading ? (
    <SkeletonList rows={3} />
  ) : detail.isError ? (
    <InfoBanner
      tone="error"
      message={getErrorMessage(detail.error)}
      actionLabel="Réessayer"
      onAction={() => detail.refetch()}
    />
  ) : (
    <Card>
      <Text style={styles.emptyText}>
        Aucun mouvement pour le moment. Les ventes en espèces apparaîtront ici.
      </Text>
    </Card>
  );

  return (
    <Screen
      header={dayHeader}
      padded={false}
      footer={
        <StickyFooter>
          <AppButton
            label="Clôturer la journée"
            icon="lock-outline"
            onPress={() => router.push('/day/close')}
          />
        </StickyFooter>
      }
    >
      <FlatList<CashMovement>
        style={styles.list}
        data={movements}
        keyExtractor={(movement) => movement.id}
        renderItem={({ item: movement }) => (
          <RowCard style={styles.movementCard}>
            <ListRow
              leadingIcon={MOVEMENT_TYPE_ICON[movement.type]}
              title={MOVEMENT_TYPE_LABEL[movement.type]}
              subtitle={`${movement.description} · ${formatTime(movement.createdAt)}`}
              trailing={
                <MoneyText
                  amount={movement.amount}
                  tone={movement.direction === 'IN' ? 'success' : 'default'}
                  prefix={movement.direction === 'IN' ? '+' : '-'}
                />
              }
            />
          </RowCard>
        )}
        ListHeaderComponent={movementsHeader}
        ListEmptyComponent={movementsEmpty}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshing={current.isRefetching || detail.isRefetching}
        onRefresh={() => {
          current.refetch();
          detail.refetch();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: layout.page,
    paddingTop: layout.md,
    paddingBottom: layout.section,
  },
  movementCard: {
    marginBottom: layout.sm,
  },
  cardStack: {
    gap: layout.sm,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: layout.md,
  },
  summaryText: {
    flex: 1,
    gap: 2,
  },
  date: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  caption: {
    ...type.caption,
    color: colors.muted,
  },
  rowDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: layout.xs,
  },
  ventilation: {
    gap: 0,
  },
  emptyText: {
    ...type.body,
    color: colors.muted,
    textAlign: 'center',
  },
  closedNote: {
    ...type.body,
    color: colors.muted,
    textAlign: 'center',
    marginTop: layout.sm,
  },
});
