import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { SectionList, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { Screen } from '@/components/ui/screen';
import { AppHeader } from '@/components/ui/app-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { RowCard } from '@/components/ui/row-card';
import { ListRow } from '@/components/ui/list-row';
import { MoneyText } from '@/components/ui/money-text';
import { StatusChip } from '@/components/ui/status-chip';
import { SkeletonList } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { colors, layout, type } from '@/lib/design/tokens';
import { formatRelativeDay, formatTime } from '@/lib/pos/format';
import { getErrorMessage } from '@/lib/pos/errors';
import { PAYMENT_STATUS, SALE_METHOD_ICON, SALE_METHOD_LABEL } from '@/lib/pos/labels';
import type { PosSale, SalesFilter } from '@/lib/pos/types';
import { useSales } from '@/hooks/pos/queries';

const EMPTY_MESSAGE: Record<SalesFilter, string> = {
  ALL: 'Aucune vente enregistrée pour le moment.',
  PAID: 'Aucune vente payée.',
  CREDIT: 'Aucune vente à crédit.',
};

interface SaleSection {
  label: string;
  data: PosSale[];
}

export default function SalesHistoryScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<SalesFilter>('ALL');
  const sales = useSales(filter);

  const sections = useMemo<SaleSection[]>(() => {
    const items = sales.data?.items ?? [];
    const groups: SaleSection[] = [];
    items.forEach((sale) => {
      const label = formatRelativeDay(sale.createdAt);
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.data.push(sale);
      else groups.push({ label, data: [sale] });
    });
    return groups;
  }, [sales.data]);

  const header = (
    <View style={styles.headerBlock}>
      <AppHeader variant="compact" title="Historique" />
      <SegmentedControl<SalesFilter>
        options={[
          { label: 'Toutes', value: 'ALL' },
          { label: 'Payées', value: 'PAID' },
          { label: 'À crédit', value: 'CREDIT' },
        ]}
        value={filter}
        onChange={setFilter}
      />
    </View>
  );

  const empty = sales.isLoading ? (
    <View style={styles.state}>
      <SkeletonList rows={6} />
    </View>
  ) : sales.isError ? (
    <View style={styles.state}>
      <ErrorState message={getErrorMessage(sales.error)} onRetry={() => sales.refetch()} />
    </View>
  ) : (
    <View style={styles.state}>
      <EmptyState
        icon="receipt-text-clock-outline"
        title="Aucune vente"
        description={EMPTY_MESSAGE[filter]}
        secondaryLabel={filter !== 'ALL' ? 'Voir toutes les ventes' : undefined}
        onSecondary={filter !== 'ALL' ? () => setFilter('ALL') : undefined}
      />
    </View>
  );

  return (
    <Screen header={header} padded={false}>
      <SectionList<PosSale, SaleSection>
        style={styles.list}
        sections={sections}
        keyExtractor={(sale) => sale.id}
        stickySectionHeadersEnabled
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.groupLabel}>{section.label}</Text>
          </View>
        )}
        renderItem={({ item: sale }) => (
          <RowCard style={styles.rowCard}>
            <ListRow
              leadingIcon={SALE_METHOD_ICON[sale.paymentMethod]}
              title={sale.reference}
              subtitle={`${formatTime(sale.createdAt)} · ${sale.customer?.name ?? 'Anonyme'} · ${SALE_METHOD_LABEL[sale.paymentMethod]}`}
              trailing={
                <View style={styles.trailing}>
                  <MoneyText amount={sale.total} currency={sale.currency} />
                  <StatusChip
                    label={PAYMENT_STATUS[sale.paymentStatus].label}
                    tone={PAYMENT_STATUS[sale.paymentStatus].tone}
                  />
                </View>
              }
              showChevron
              onPress={() => router.push(`/sell/receipt/${sale.id}?from=history`)}
            />
          </RowCard>
        )}
        ListEmptyComponent={empty}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshing={sales.isRefetching}
        onRefresh={() => sales.refetch()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerBlock: {
    gap: layout.sm,
  },
  list: {
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
    paddingHorizontal: layout.page,
    paddingBottom: layout.section,
  },
  state: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: layout.xl,
  },
  sectionHeader: {
    backgroundColor: colors.background,
    paddingTop: layout.md,
    paddingBottom: layout.xs,
  },
  groupLabel: {
    ...type.caption,
    color: colors.muted,
    marginLeft: layout.xs,
  },
  rowCard: {
    marginBottom: layout.sm,
  },
  trailing: {
    alignItems: 'flex-end',
    gap: 4,
  },
});
