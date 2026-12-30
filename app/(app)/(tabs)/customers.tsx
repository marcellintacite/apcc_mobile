import { useState } from 'react';
import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { Screen } from '@/components/ui/screen';
import { AppHeader, HeaderAction } from '@/components/ui/app-header';
import { SearchField } from '@/components/ui/search-field';
import { RowCard } from '@/components/ui/row-card';
import { ListRow } from '@/components/ui/list-row';
import { MoneyText } from '@/components/ui/money-text';
import { SkeletonList } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { colors, layout, type } from '@/lib/design/tokens';
import { getErrorMessage } from '@/lib/pos/errors';
import { parseAmount } from '@/lib/pos/money';
import type { DepotCustomer } from '@/lib/pos/types';
import { useCustomers, usePosContext } from '@/hooks/pos/queries';
import { useDebouncedValue } from '@/hooks/use-debounced-value';

export default function CustomersScreen() {
  const router = useRouter();
  const context = usePosContext();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);
  const customers = useCustomers(debouncedSearch);

  const shopName = context.data?.shop.name ?? 'Clients du dépôt';
  const trimmedSearch = search.trim();
  const items = customers.data?.items ?? [];

  const header = (
    <View style={styles.headerBlock}>
      <AppHeader
        title="Clients"
        subtitle={shopName}
        brand
        right={
          <HeaderAction
            label="Nouveau"
            icon="account-plus-outline"
            onPress={() => router.push('/customers/new')}
          />
        }
      />
      <SearchField value={search} onChangeText={setSearch} placeholder="Rechercher un client…" />
    </View>
  );

  const empty = customers.isLoading ? (
    <View style={styles.state}>
      <SkeletonList rows={5} />
    </View>
  ) : customers.isError ? (
    <View style={styles.state}>
      <ErrorState message={getErrorMessage(customers.error)} onRetry={() => customers.refetch()} />
    </View>
  ) : trimmedSearch ? (
    <View style={styles.state}>
      <EmptyState
        icon="magnify-close"
        title="Aucun résultat"
        description={`Aucun client ne correspond à « ${trimmedSearch} ».`}
        secondaryLabel="Effacer la recherche"
        onSecondary={() => setSearch('')}
      />
    </View>
  ) : (
    <View style={styles.state}>
      <EmptyState
        icon="account-group-outline"
        title="Aucun client dans ce dépôt"
        description="Créez un client pour enregistrer une vente à crédit ou un remboursement."
        actionLabel="Nouveau client"
        onAction={() => router.push('/customers/new')}
      />
    </View>
  );

  const renderItem = ({ item }: { item: DepotCustomer }) => {
    const hasBalance = (parseAmount(item.outstandingBalance) ?? 0) > 0;
    return (
      <RowCard>
        <ListRow
          title={item.name}
          subtitle={item.phone ?? undefined}
          trailing={
            <View style={styles.balance}>
              {hasBalance ? (
                <>
                  <Text style={styles.balanceLabel}>Solde dû</Text>
                  <MoneyText
                    amount={item.outstandingBalance}
                    currency={item.currency}
                    tone="warning"
                  />
                </>
              ) : (
                <Text style={styles.upToDate}>À jour</Text>
              )}
            </View>
          }
          showChevron
          onPress={() => router.push(`/customers/${item.id}`)}
        />
      </RowCard>
    );
  };

  return (
    <Screen header={header} padded={false}>
      <FlatList<DepotCustomer>
        style={styles.list}
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={
          items.length > 0 ? (
            <Text style={styles.summary}>
              {items.length} client{items.length > 1 ? 's' : ''}
            </Text>
          ) : null
        }
        ListEmptyComponent={empty}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshing={customers.isRefetching}
        onRefresh={() => {
          context.refetch();
          customers.refetch();
        }}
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
    paddingTop: layout.md,
    paddingBottom: layout.section,
    gap: layout.sm,
  },
  summary: {
    ...type.caption,
    color: colors.muted,
    marginBottom: layout.xs,
  },
  state: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: layout.xl,
  },
  balance: {
    alignItems: 'flex-end',
    gap: 2,
  },
  balanceLabel: {
    ...type.caption,
    color: colors.muted,
  },
  upToDate: {
    ...type.label,
    color: colors.muted,
  },
});
