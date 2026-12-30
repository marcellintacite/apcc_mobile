import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { colors, layout, radius, type } from '@/lib/design/tokens';
import { AppButton } from '@/components/ui/buttons';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'destructive';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  tone = 'primary',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={loading ? undefined : onCancel} />
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <View style={styles.actions}>
            <AppButton
              label={cancelLabel}
              onPress={onCancel}
              variant="secondary"
              disabled={loading}
              fullWidth={false}
              style={styles.action}
            />
            <AppButton
              label={confirmLabel}
              onPress={onConfirm}
              variant={tone === 'destructive' ? 'destructive' : 'primary'}
              loading={loading}
              fullWidth={false}
              style={styles.action}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: layout['2xl'],
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: layout.xl,
    gap: layout.md,
  },
  title: {
    ...type.sectionTitle,
    fontSize: 18,
    lineHeight: 24,
    color: colors.ink,
  },
  message: {
    ...type.body,
    color: colors.muted,
  },
  actions: {
    flexDirection: 'row',
    gap: layout.sm,
    marginTop: layout.sm,
  },
  action: {
    flex: 1,
  },
});
