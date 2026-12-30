import { StyleSheet, Text, View } from 'react-native';
import { colors, layout, type } from '@/lib/design/tokens';

interface SummaryRowProps {
  label: string;
  value: React.ReactNode;
  emphasis?: 'default' | 'strong';
  muted?: boolean;
}

export function SummaryRow({ label, value, emphasis = 'default', muted = false }: SummaryRowProps) {
  return (
    <View style={styles.row}>
      <Text style={[styles.label, muted && styles.muted, emphasis === 'strong' && styles.strong]}>
        {label}
      </Text>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text
          style={[
            styles.value,
            muted && styles.muted,
            emphasis === 'strong' && styles.strongValue,
          ]}
        >
          {value}
        </Text>
      ) : (
        <View style={styles.valueNode}>{value}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: layout.sm,
    gap: layout.md,
  },
  label: {
    ...type.body,
    color: colors.muted,
    flex: 1,
  },
  value: {
    ...type.bodyStrong,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  valueNode: {
    alignItems: 'flex-end',
  },
  muted: {
    color: colors.muted,
  },
  strong: {
    ...type.sectionTitle,
    color: colors.ink,
  },
  strongValue: {
    ...type.sectionTitle,
    fontVariant: ['tabular-nums'],
    color: colors.ink,
  },
});
