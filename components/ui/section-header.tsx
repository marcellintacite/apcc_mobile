import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { colors, layout, type } from '@/lib/design/tokens';

interface SectionHeaderProps {
  title: string;
  caption?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function SectionHeader({ title, caption, actionLabel, onAction }: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.titleBlock}>
        <Text style={styles.title}>{title}</Text>
        {caption ? <Text style={styles.caption}>{caption}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          hitSlop={8}
          style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
        >
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: layout.xl,
    marginBottom: layout.sm,
    gap: layout.md,
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    ...type.sectionTitle,
    color: colors.ink,
  },
  caption: {
    ...type.caption,
    color: colors.muted,
    marginTop: 2,
  },
  action: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: layout.xs,
  },
  actionPressed: {
    opacity: 0.6,
  },
  actionText: {
    ...type.label,
    color: colors.brand,
  },
});
