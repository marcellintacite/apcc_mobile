import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import { colors, layout, tones, type } from '@/lib/design/tokens';

interface ListRowProps {
  title: string;
  subtitle?: string;
  leadingIcon?: string;
  trailing?: React.ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  showChevron?: boolean;
  disabled?: boolean;
}

export function ListRow({
  title,
  subtitle,
  leadingIcon,
  trailing,
  onPress,
  destructive = false,
  showChevron = false,
  disabled = false,
}: ListRowProps) {
  const content = (
    <>
      {leadingIcon ? (
        <View style={[styles.iconWrap, destructive && { backgroundColor: tones.error.bg }]}>
          <MaterialCommunityIcons
            name={leadingIcon as never}
            size={20}
            color={destructive ? tones.error.fg : colors.brand}
          />
        </View>
      ) : null}
      <View style={styles.textBlock}>
        <Text style={[styles.title, destructive && styles.destructiveTitle]} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      {showChevron ? (
        <MaterialCommunityIcons name="chevron-right" size={22} color={colors.borderStrong} />
      ) : null}
    </>
  );

  if (!onPress) {
    return <View style={styles.row}>{content}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: layout.touchTarget + 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.lg,
    paddingVertical: layout.md,
    gap: layout.md,
    backgroundColor: colors.surface,
  },
  pressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  disabled: {
    opacity: 0.5,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  destructiveTitle: {
    color: tones.error.fg,
  },
  subtitle: {
    ...type.caption,
    color: colors.muted,
  },
  trailing: {
    alignItems: 'flex-end',
  },
});
