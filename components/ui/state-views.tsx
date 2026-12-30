import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, layout, radius, tones, type } from '@/lib/design/tokens';
import { AppButton } from '@/components/ui/buttons';

interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

export function EmptyState({
  icon = 'tray-alert',
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>
        <MaterialCommunityIcons name={icon as never} size={28} color={colors.brand} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <AppButton label={actionLabel} onPress={onAction} style={styles.action} fullWidth={false} />
      ) : null}
      {secondaryLabel && onSecondary ? (
        <AppButton
          label={secondaryLabel}
          onPress={onSecondary}
          variant="text"
          style={styles.secondaryAction}
          fullWidth={false}
        />
      ) : null}
    </View>
  );
}

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Impossible de charger les données',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <View style={styles.container}>
      <View style={[styles.iconCircle, { backgroundColor: tones.error.bg }]}>
        <MaterialCommunityIcons name="alert-circle-outline" size={28} color={tones.error.fg} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.description}>{message}</Text> : null}
      {onRetry ? (
        <AppButton
          label="Réessayer"
          onPress={onRetry}
          variant="secondary"
          icon="refresh"
          style={styles.action}
          fullWidth={false}
        />
      ) : null}
    </View>
  );
}

interface PermissionDeniedStateProps {
  title?: string;
  message?: string;
}

export function PermissionDeniedState({
  title = 'Accès non autorisé',
  message = "Vous n'avez pas la permission d'accéder à cette section.",
}: PermissionDeniedStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>
        <MaterialCommunityIcons name="lock-outline" size={28} color={colors.brand} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{message}</Text>
    </View>
  );
}

interface NoShopStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  onLogout?: () => void;
}

export function NoShopState({
  title = 'Aucun dépôt affecté',
  message = "Aucun dépôt n'est affecté à votre compte. Contactez le Directeur Commercial.",
  onRetry,
  onLogout,
}: NoShopStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>
        <MaterialCommunityIcons name="store-off-outline" size={28} color={colors.brand} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{message}</Text>
      {onRetry ? (
        <AppButton
          label="Réessayer"
          onPress={onRetry}
          variant="secondary"
          icon="refresh"
          style={styles.action}
          fullWidth={false}
        />
      ) : null}
      {onLogout ? (
        <AppButton
          label="Se déconnecter"
          onPress={onLogout}
          variant="text"
          style={styles.secondaryAction}
          fullWidth={false}
        />
      ) : null}
    </View>
  );
}

interface LoadingStateProps {
  label?: string;
}

export function LoadingState({ label }: LoadingStateProps) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator size="large" color={colors.brand} />
      {label ? <Text style={styles.description}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: layout['2xl'],
    paddingVertical: layout['3xl'],
    gap: layout.sm,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: layout.sm,
  },
  title: {
    ...type.sectionTitle,
    fontSize: 17,
    lineHeight: 24,
    color: colors.ink,
    textAlign: 'center',
  },
  description: {
    ...type.body,
    color: colors.muted,
    textAlign: 'center',
  },
  action: {
    marginTop: layout.md,
    paddingHorizontal: layout['2xl'],
  },
  secondaryAction: {
    marginTop: layout.xs,
    paddingHorizontal: layout.lg,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: layout.md,
    paddingVertical: layout['4xl'],
  },
});
