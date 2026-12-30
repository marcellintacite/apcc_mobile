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
import { GroupCard, GroupDivider } from '@/components/ui/group-card';
import { ListRow } from '@/components/ui/list-row';
import { InfoBanner } from '@/components/ui/info-banner';
import { SkeletonList } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/state-views';
import { AppButton } from '@/components/ui/buttons';
import { StickyFooter } from '@/components/ui/sticky-footer';
import { colors, layout, radius, type } from '@/lib/design/tokens';
import { formatDateShort, formatDateTime, formatMoney } from '@/lib/pos/format';
import { getErrorMessage } from '@/lib/pos/errors';
import { POS_PERMISSIONS } from '@/lib/pos/constants';
import {
  PAYMENT_METHOD_ICON,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS,
} from '@/lib/pos/labels';
import { parseAmount } from '@/lib/pos/money';
import { useCurrentCashSession, useCustomer, usePosContext } from '@/hooks/pos/queries';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export default function CustomerDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; paid?: string }>();
  const id = params.id;
  const customer = useCustomer(id);
  const context = usePosContext();
  const current = useCurrentCashSession();

  if (customer.isLoading) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Client" />
        <SkeletonList rows={4} />
      </Screen>
    );
  }

  if (customer.isError || !customer.data) {
    return (
      <Screen padded>
        <AppHeader variant="compact" title="Client" />
        <ErrorState
          message={getErrorMessage(customer.error, 'Client introuvable.')}
          onRetry={() => customer.refetch()}
        />
      </Screen>
    );
  }

  const detail = customer.data;
  const balanceCents = Math.round((parseAmount(detail.outstandingBalance) ?? 0) * 100);
  const canCollect =
    (context.data?.permissions.includes(POS_PERMISSIONS.paymentsCreate) ?? true) &&
    detail.status === 'ACTIVE';
  const hasOpenSession = Boolean(current.data?.session);

  const handleCollect = () => {
    if (balanceCents <= 0) return;
    if (!hasOpenSession) {
      router.push('/day/open');
      return;
    }
    router.push(`/customers/${detail.id}/payment`);
  };

  return (
    <Screen
      scroll
      header={<AppHeader variant="compact" title="Client" />}
      footer={
        canCollect ? (
          <StickyFooter>
            <AppButton
              label="Enregistrer un remboursement"
              icon="cash-plus"
              disabled={balanceCents <= 0}
              onPress={handleCollect}
            />
          </StickyFooter>
        ) : undefined
      }
      refreshing={customer.isRefetching}
      onRefresh={() => customer.refetch()}
    >
      {params.paid === '1' ? (
        <InfoBanner tone="success" message="Paiement enregistré." />
      ) : null}

      <Card style={styles.card}>
        <View style={styles.identityTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials(detail.name)}</Text>
          </View>
          <View style={styles.identityText}>
            <Text style={styles.name}>{detail.name}</Text>
            <Text style={styles.caption}>Client du dépôt</Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.contactRow}>
          <MaterialCommunityIcons name="phone-outline" size={18} color={colors.muted} />
          <Text style={styles.contactText}>{detail.phone || 'Téléphone non renseigné'}</Text>
        </View>
        {detail.address ? (
          <View style={styles.contactRow}>
            <MaterialCommunityIcons name="map-marker-outline" size={18} color={colors.muted} />
            <Text style={styles.contactText}>{detail.address}</Text>
          </View>
        ) : null}
      </Card>

      <Card style={styles.balanceCard}>
        <Text style={styles.caption}>Solde dû</Text>
        <MoneyText
          amount={detail.outstandingBalance}
          currency={detail.currency}
          size="lg"
        />
        <Text style={styles.helper}>Ventes à crédit non réglées</Text>
        {canCollect && balanceCents <= 0 ? (
          <Text style={styles.helperCenter}>Aucun solde à recouvrer.</Text>
        ) : null}
      </Card>

      <SectionHeader title="Ventes à crédit" />
      {detail.creditSales.length === 0 ? (
        <Card>
          <Text style={styles.emptyText}>Aucune vente à crédit.</Text>
        </Card>
      ) : (
        <GroupCard>
          {detail.creditSales.map((sale, index) => (
            <View key={sale.id}>
              {index > 0 ? <GroupDivider /> : null}
              <ListRow
                title={sale.reference}
                subtitle={
                  sale.paymentStatus === 'PAID'
                    ? formatDateShort(sale.createdAt)
                    : `${formatDateShort(sale.createdAt)} · Reste ${formatMoney(sale.remainingBalance, sale.currency)}`
                }
                trailing={
                  <StatusChip
                    label={PAYMENT_STATUS[sale.paymentStatus].label}
                    tone={PAYMENT_STATUS[sale.paymentStatus].tone}
                  />
                }
                showChevron
                onPress={() => router.push(`/sell/receipt/${sale.id}?from=customer`)}
              />
            </View>
          ))}
        </GroupCard>
      )}

      <SectionHeader title="Paiements" />
      {detail.payments.length === 0 ? (
        <Card>
          <Text style={styles.emptyText}>Aucun paiement enregistré.</Text>
        </Card>
      ) : (
        <GroupCard>
          {detail.payments.map((payment, index) => (
            <View key={payment.id}>
              {index > 0 ? <GroupDivider /> : null}
              <ListRow
                leadingIcon={PAYMENT_METHOD_ICON[payment.method]}
                title={formatDateTime(payment.createdAt)}
                subtitle={
                  payment.reference
                    ? `${PAYMENT_METHOD_LABEL[payment.method]} · ${payment.reference}`
                    : PAYMENT_METHOD_LABEL[payment.method]
                }
                trailing={
                  <MoneyText
                    amount={payment.amount}
                    currency={detail.currency}
                    tone="success"
                    prefix="+"
                  />
                }
              />
            </View>
          ))}
        </GroupCard>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: layout.md,
    marginTop: layout.sm,
  },
  identityTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...type.bodyStrong,
    color: colors.onAccent,
  },
  identityText: {
    flex: 1,
    gap: 2,
  },
  name: {
    ...type.sectionTitle,
    fontSize: 18,
    lineHeight: 24,
    color: colors.ink,
  },
  caption: {
    ...type.caption,
    color: colors.muted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.sm,
  },
  contactText: {
    ...type.body,
    color: colors.ink,
    flex: 1,
  },
  balanceCard: {
    gap: layout.xs,
    marginTop: layout.md,
  },
  helper: {
    ...type.caption,
    color: colors.muted,
  },
  helperCenter: {
    ...type.caption,
    color: colors.muted,
    textAlign: 'center',
  },
  emptyText: {
    ...type.body,
    color: colors.muted,
    textAlign: 'center',
  },
});
