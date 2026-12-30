import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { OfflineStatusBar } from '@/components/ui/offline-status-bar';
import { colors, layout } from '@/lib/design/tokens';

interface ScreenProps {
  children: ReactNode;
  /** Fixed header rendered above the content — it never scrolls away. */
  header?: ReactNode;
  scroll?: boolean;
  /** Horizontal page padding for the body (the header is always padded). */
  padded?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  footer?: ReactNode;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

export function Screen({
  children,
  header,
  scroll = false,
  padded = true,
  refreshing = false,
  onRefresh,
  footer,
  edges = ['top'],
  style,
  contentStyle,
}: ScreenProps) {
  const body = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scrollContent, padded && styles.padded, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brand}
            colors={[colors.brand]}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, padded && styles.padded, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView style={[styles.root, style]} edges={edges}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.column, styles.flex]}>
          {header ? <View style={styles.header}>{header}</View> : null}
          <OfflineStatusBar />
          {body}
        </View>
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  column: {
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
  },
  header: {
    paddingHorizontal: layout.page,
    paddingTop: layout.xs,
    paddingBottom: layout.sm,
    backgroundColor: colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: layout.md,
    paddingBottom: layout.section,
  },
  padded: {
    paddingHorizontal: layout.page,
  },
});
