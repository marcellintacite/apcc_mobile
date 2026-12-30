import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import { layout, radius, tones, type Tone, type } from '@/lib/design/tokens';

interface InfoBannerProps {
  tone?: Tone;
  message: string;
  icon?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function InfoBanner({ tone = 'info', message, icon, actionLabel, onAction }: InfoBannerProps) {
  const meta = tones[tone];
  return (
    <View style={[styles.banner, { backgroundColor: meta.bg, borderColor: meta.border }]}>
      <MaterialCommunityIcons name={(icon ?? meta.icon) as never} size={18} color={meta.fg} />
      <Text style={[styles.message, { color: meta.fg }]}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button" accessibilityLabel={actionLabel}>
          <Text style={[styles.action, { color: meta.fg }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: layout.sm,
    borderRadius: radius.control,
    borderWidth: 1,
    paddingHorizontal: layout.md,
    paddingVertical: layout.md,
  },
  message: {
    ...type.body,
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
  action: {
    ...type.label,
    textDecorationLine: 'underline',
  },
});
