import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import { fontFamily, radius, tones, type Tone } from '@/lib/design/tokens';

interface StatusChipProps {
  label: string;
  tone: Tone;
  icon?: string;
}

export function StatusChip({ label, tone, icon }: StatusChipProps) {
  const meta = tones[tone];
  return (
    <View style={[styles.chip, { backgroundColor: meta.bg, borderColor: meta.border }]}>
      <MaterialCommunityIcons
        name={(icon ?? meta.icon) as never}
        size={14}
        color={meta.fg}
      />
      <Text style={[styles.label, { color: meta.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  label: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    lineHeight: 16,
  },
});
