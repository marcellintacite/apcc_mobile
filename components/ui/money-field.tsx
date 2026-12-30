import { StyleSheet } from 'react-native';
import { FormField } from '@/components/ui/form-field';

interface MoneyFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  currency?: string;
  required?: boolean;
  error?: string | null;
  helper?: string;
  placeholder?: string;
  editable?: boolean;
  onBlur?: () => void;
}

function sanitizeMoneyInput(text: string): string {
  const cleaned = text.replace(/[^0-9.,]/g, '');
  const parts = cleaned.split(/[.,]/);
  if (parts.length <= 1) return parts[0] ?? '';
  return `${parts[0]},${parts.slice(1).join('').slice(0, 2)}`;
}

export function MoneyField({
  label,
  value,
  onChangeText,
  currency = 'USD',
  required = false,
  error,
  helper,
  placeholder = '0,00',
  editable = true,
  onBlur,
}: MoneyFieldProps) {
  return (
    <FormField
      label={label}
      value={value}
      onChangeText={(text) => onChangeText(sanitizeMoneyInput(text))}
      placeholder={placeholder}
      required={required}
      error={error}
      helper={helper}
      suffix={currency === 'USD' ? '$US' : currency}
      keyboardType="decimal-pad"
      editable={editable}
      onBlur={onBlur}
      style={styles.field}
    />
  );
}

const styles = StyleSheet.create({
  field: {},
});
