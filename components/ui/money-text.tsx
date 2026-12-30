import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { colors, tones, type } from '@/lib/design/tokens';
import { formatMoney } from '@/lib/pos/format';

type MoneyTone = 'default' | 'muted' | 'brand' | 'success' | 'error' | 'warning';
type MoneySize = 'sm' | 'md' | 'lg';

interface MoneyTextProps {
  amount: string | number | null | undefined;
  currency?: string;
  size?: MoneySize;
  tone?: MoneyTone;
  align?: 'left' | 'right' | 'center';
  prefix?: string;
  style?: StyleProp<TextStyle>;
}

const toneColor: Record<MoneyTone, string> = {
  default: colors.ink,
  muted: colors.muted,
  brand: colors.brand,
  success: tones.success.fg,
  error: tones.error.fg,
  warning: colors.ink,
};

const sizeStyle = {
  sm: { fontFamily: type.caption.fontFamily, fontSize: 12, lineHeight: 16 },
  md: { fontFamily: type.amount.fontFamily, fontSize: 16, lineHeight: 22 },
  lg: { fontFamily: type.amountLarge.fontFamily, fontSize: 24, lineHeight: 30 },
} as const;

export function MoneyText({
  amount,
  currency = 'USD',
  size = 'md',
  tone = 'default',
  align = 'left',
  prefix,
  style,
}: MoneyTextProps) {
  return (
    <Text
      numberOfLines={1}
      style={[
        styles.base,
        sizeStyle[size],
        { color: toneColor[tone], textAlign: align },
        style,
      ]}
    >
      {prefix ? `${prefix} ` : ''}
      {formatMoney(amount, currency)}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    fontVariant: ['tabular-nums'],
  },
});
