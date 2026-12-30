import { useState, type ReactNode } from 'react';
import {
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, layout, radius, tones, type } from '@/lib/design/tokens';

interface FormFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string | null;
  helper?: string;
  suffix?: string;
  multiline?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoComplete?: TextInputProps['autoComplete'];
  editable?: boolean;
  maxLength?: number;
  secureTextEntry?: boolean;
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: TextInputProps['onSubmitEditing'];
  trailing?: ReactNode;
  onBlur?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  required = false,
  error,
  helper,
  suffix,
  multiline = false,
  keyboardType,
  autoCapitalize,
  autoComplete,
  editable = true,
  maxLength,
  secureTextEntry = false,
  returnKeyType,
  onSubmitEditing,
  trailing,
  onBlur,
  style,
  testID,
}: FormFieldProps) {
  const [focused, setFocused] = useState(false);
  const hasError = Boolean(error);

  return (
    <View style={[styles.wrap, style]}>
      <RNText style={styles.label}>
        {label}
        {required ? <RNText style={styles.required}> *</RNText> : null}
      </RNText>
      <View
        style={[
          styles.inputWrap,
          multiline && styles.inputWrapMultiline,
          focused && { borderColor: colors.brand },
          hasError && { borderColor: tones.error.fg },
          !editable && styles.disabled,
        ]}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.borderStrong}
          style={[styles.input, multiline && styles.inputMultiline]}
          multiline={multiline}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          editable={editable}
          maxLength={maxLength}
          secureTextEntry={secureTextEntry}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          testID={testID}
        />
        {suffix ? <RNText style={styles.suffix}>{suffix}</RNText> : null}
        {trailing}
      </View>
      {hasError ? (
        <View style={styles.messageRow}>
          <MaterialCommunityIcons name="alert-circle-outline" size={14} color={tones.error.fg} />
          <RNText style={[styles.message, { color: tones.error.fg }]}>{error}</RNText>
        </View>
      ) : helper ? (
        <RNText style={styles.helper}>{helper}</RNText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  label: {
    ...type.label,
    color: colors.ink,
  },
  required: {
    color: tones.error.fg,
  },
  inputWrap: {
    minHeight: layout.buttonHeight,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.md,
  },
  inputWrapMultiline: {
    alignItems: 'flex-start',
    minHeight: 88,
    paddingVertical: layout.md,
  },
  input: {
    flex: 1,
    ...type.body,
    fontSize: 15,
    color: colors.ink,
    paddingVertical: 0,
  },
  inputMultiline: {
    minHeight: 64,
    textAlignVertical: 'top',
  },
  suffix: {
    ...type.label,
    color: colors.muted,
    marginLeft: layout.sm,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  message: {
    ...type.caption,
    flex: 1,
  },
  helper: {
    ...type.caption,
    color: colors.muted,
  },
  disabled: {
    backgroundColor: colors.surfaceSubtle,
  },
});
