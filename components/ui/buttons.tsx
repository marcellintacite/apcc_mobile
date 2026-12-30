import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, layout, radius, tones, type } from '@/lib/design/tokens';

type ButtonVariant = 'primary' | 'secondary' | 'text' | 'destructive';

interface AppButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: string;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const variantStyles: Record<ButtonVariant, { bg: string; border: string; text: string }> = {
  primary: { bg: colors.brand, border: colors.brand, text: colors.white },
  secondary: { bg: colors.surface, border: colors.borderStrong, text: colors.brand },
  text: { bg: 'transparent', border: 'transparent', text: colors.brand },
  destructive: { bg: tones.error.bg, border: tones.error.border, text: tones.error.fg },
};

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  fullWidth = true,
  style,
  accessibilityLabel,
}: AppButtonProps) {
  const meta = variantStyles[variant];
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: meta.bg, borderColor: meta.border },
        fullWidth && styles.fullWidth,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={meta.text} />
      ) : icon ? (
        <MaterialCommunityIcons name={icon as never} size={20} color={meta.text} />
      ) : null}
      <Text style={[styles.label, { color: meta.text }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: layout.buttonHeight,
    borderRadius: radius.control,
    borderWidth: 1,
    paddingHorizontal: layout.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: layout.sm,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.45,
  },
  label: {
    ...type.label,
    fontSize: 15,
  },
});
