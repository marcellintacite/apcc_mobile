import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import { colors, layout, radius, type } from '@/lib/design/tokens';

interface QuantityStepperProps {
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  unit?: string;
  disabled?: boolean;
}

export function QuantityStepper({
  value,
  onChange,
  min = 0,
  max,
  unit,
  disabled = false,
}: QuantityStepperProps) {
  const current = value ?? min;
  const canDecrement = !disabled && value !== null && current > min;
  const canIncrement = !disabled && (max === undefined || current < max);

  const handleText = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '');
    if (!digits) {
      onChange(null);
      return;
    }
    onChange(parseInt(digits, 10));
  };

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => onChange(Math.max(min, current - 1))}
        disabled={!canDecrement}
        accessibilityRole="button"
        accessibilityLabel="Diminuer la quantité"
        style={({ pressed }) => [
          styles.button,
          pressed && styles.pressed,
          !canDecrement && styles.disabled,
        ]}
      >
        <MaterialCommunityIcons name="minus" size={20} color={colors.ink} />
      </Pressable>
      <View style={styles.inputWrap}>
        <TextInput
          value={value === null ? '' : String(value)}
          onChangeText={handleText}
          keyboardType="number-pad"
          editable={!disabled}
          placeholder="0"
          placeholderTextColor={colors.borderStrong}
          style={styles.input}
          accessibilityLabel="Quantité"
        />
        {unit ? <Text style={styles.unit}>{unit}</Text> : null}
      </View>
      <Pressable
        onPress={() => onChange(Math.min(max ?? Number.MAX_SAFE_INTEGER, current + 1))}
        disabled={!canIncrement}
        accessibilityRole="button"
        accessibilityLabel="Augmenter la quantité"
        style={({ pressed }) => [
          styles.button,
          pressed && styles.pressed,
          !canIncrement && styles.disabled,
        ]}
      >
        <MaterialCommunityIcons name="plus" size={20} color={colors.ink} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.sm,
  },
  button: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  disabled: {
    opacity: 0.4,
  },
  inputWrap: {
    minWidth: 72,
    height: layout.touchTarget,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.sm,
    gap: 4,
  },
  input: {
    minWidth: 36,
    flex: 1,
    ...type.amount,
    fontSize: 15,
    color: colors.ink,
    textAlign: 'center',
    padding: 0,
  },
  unit: {
    ...type.caption,
    color: colors.muted,
  },
});
