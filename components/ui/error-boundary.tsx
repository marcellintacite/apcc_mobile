import { Component, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import { colors, layout, radius, tones, type } from '@/lib/design/tokens';
import { AppButton } from '@/components/ui/buttons';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/** Last-resort fallback so a render error shows a recoverable screen instead of killing the app. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('[ErrorBoundary]', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <View style={styles.root}>
        <View style={[styles.iconCircle]}>
          <MaterialCommunityIcons name="alert-circle-outline" size={28} color={tones.error.fg} />
        </View>
        <Text style={styles.title}>Une erreur est survenue</Text>
        <Text style={styles.body}>
          L’application a rencontré un problème inattendu. Réessayez pour continuer.
        </Text>
        <AppButton
          label="Réessayer"
          icon="refresh"
          onPress={() => this.setState({ hasError: false })}
          fullWidth={false}
          style={styles.action}
        />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: layout['2xl'],
    gap: layout.sm,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: tones.error.bg,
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
  body: {
    ...type.body,
    color: colors.muted,
    textAlign: 'center',
  },
  action: {
    marginTop: layout.md,
    paddingHorizontal: layout['2xl'],
  },
});
