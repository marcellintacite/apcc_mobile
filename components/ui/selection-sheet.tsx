import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import { colors, layout, radius, type } from '@/lib/design/tokens';
import { BottomSheet } from '@/components/ui/bottom-sheet';

export interface SelectionOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  icon?: string;
}

interface SelectionSheetProps<T extends string> {
  visible: boolean;
  onDismiss: () => void;
  title: string;
  options: SelectionOption<T>[];
  selected?: T | null;
  onSelect: (value: T) => void;
}

export function SelectionSheet<T extends string>({
  visible,
  onDismiss,
  title,
  options,
  selected,
  onSelect,
}: SelectionSheetProps<T>) {
  return (
    <BottomSheet visible={visible} onDismiss={onDismiss} title={title}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {options.map((option) => {
          const isSelected = option.value === selected;
          return (
            <Pressable
              key={option.value}
              onPress={() => {
                onSelect(option.value);
                onDismiss();
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={option.label}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              {option.icon ? (
                <View style={styles.iconWrap}>
                  <MaterialCommunityIcons name={option.icon as never} size={20} color={colors.brand} />
                </View>
              ) : null}
              <View style={styles.textBlock}>
                <Text style={styles.label}>{option.label}</Text>
                {option.description ? (
                  <Text style={styles.description}>{option.description}</Text>
                ) : null}
              </View>
              <MaterialCommunityIcons
                name={isSelected ? 'radiobox-marked' : 'radiobox-blank'}
                size={22}
                color={isSelected ? colors.brand : colors.borderStrong}
              />
            </Pressable>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.md,
    minHeight: layout.touchTarget + 8,
    paddingVertical: layout.md,
    paddingHorizontal: layout.sm,
    borderRadius: radius.control,
  },
  pressed: {
    backgroundColor: colors.surfaceSubtle,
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
  label: {
    ...type.bodyStrong,
    color: colors.ink,
  },
  description: {
    ...type.caption,
    color: colors.muted,
  },
});
