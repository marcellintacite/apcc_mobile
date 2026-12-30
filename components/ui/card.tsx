import { StyleSheet, View } from 'react-native';
import { colors, layout, radius, type } from '@/lib/design/tokens';

interface CardProps {
  children: React.ReactNode;
  style?: object;
  padded?: boolean;
}

export function Card({ children, style, padded = true }: CardProps) {
  return <View style={[styles.card, padded && styles.padded, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  padded: {
    padding: layout.card,
  },
});

export const cardStyles = StyleSheet.create({
  stack: {
    gap: layout.md,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: layout.md,
  },
  title: {
    ...type.sectionTitle,
    color: colors.ink,
  },
  body: {
    ...type.body,
    color: colors.muted,
  },
  caption: {
    ...type.caption,
    color: colors.muted,
  },
});
