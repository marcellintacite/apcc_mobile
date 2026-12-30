import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import {
  colors,
  layout,
  radius,
  type,
} from '@/lib/design/tokens';
import { formatMoney } from '@/lib/pos/format';
import type { ClosedCashSessionSummary } from '@/lib/pos/types';
import { StatusChip } from '@/components/ui/status-chip';
import { MoneyText } from '@/components/ui/money-text';
import { AppButton } from '@/components/ui/buttons';

interface DayBarProps {
  expectedCash: string;
  currency?: string;
  onPress: () => void;
}

export function DayBar({ expectedCash, currency = 'USD', onPress }: DayBarProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Journée ouverte, caisse théorique ${formatMoney(expectedCash, currency)}`}
      style={({ pressed }) => [styles.bar, pressed && styles.barPressed]}
    >
      <View style={styles.barIcon}>
        <MaterialCommunityIcons name="cash-register" size={20} color={colors.brand} />
      </View>
      <View style={styles.barText}>
        <StatusChip label="Journée ouverte" tone="success" />
        <Text style={styles.barCaption}>Caisse théorique</Text>
      </View>
      <MoneyText amount={expectedCash} currency={currency} size="md" />
      <MaterialCommunityIcons name="chevron-right" size={22} color={colors.borderStrong} />
    </Pressable>
  );
}

interface DayGateProps {
  closedToday?: ClosedCashSessionSummary | null;
  onOpen: () => void;
  onViewDay: () => void;
}

export function DayGate({ closedToday, onOpen, onViewDay }: DayGateProps) {
  if (closedToday) {
    return (
      <View style={styles.gate}>
        <View style={styles.gateIcon}>
          <MaterialCommunityIcons name="lock-outline" size={28} color={colors.brand} />
        </View>
        <Text style={styles.gateTitle}>Journée clôturée</Text>
        <Text style={styles.gateBody}>
          Les ventes sont bloquées jusqu’à la prochaine journée.
        </Text>
        <AppButton
          label="Voir le récapitulatif"
          variant="secondary"
          icon="clipboard-text-outline"
          onPress={onViewDay}
          fullWidth={false}
        />
      </View>
    );
  }

  return (
    <View style={styles.gate}>
      <View style={styles.gateIcon}>
        <MaterialCommunityIcons name="cash-register" size={28} color={colors.brand} />
      </View>
      <Text style={styles.gateTitle}>Ouvrez la journée pour vendre</Text>
      <Text style={styles.gateBody}>
        Comptez le fond de caisse avant la première vente. Les ventes en espèces et les
        remboursements seront suivis dans la caisse du jour.
      </Text>
      <AppButton
        label="Ouvrir la journée"
        icon="lock-open-variant-outline"
        onPress={onOpen}
        fullWidth={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.md,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: layout.md,
    paddingVertical: layout.md,
    minHeight: layout.touchTarget + 16,
  },
  barPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  barIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barText: {
    flex: 1,
    gap: 4,
    alignItems: 'flex-start',
  },
  barCaption: {
    ...type.caption,
    color: colors.muted,
  },
  gate: {
    alignItems: 'center',
    paddingHorizontal: layout.md,
    paddingVertical: layout['3xl'],
    gap: layout.md,
  },
  gateIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gateTitle: {
    ...type.sectionTitle,
    fontSize: 17,
    lineHeight: 24,
    color: colors.ink,
    textAlign: 'center',
  },
  gateBody: {
    ...type.body,
    color: colors.muted,
    textAlign: 'center',
  },
});
