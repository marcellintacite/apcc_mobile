import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { IconButton, Text } from 'react-native-paper';
import { colors, layout, type } from '@/lib/design/tokens';

const brandLogo = require('@/assets/images/apcc-brand.png');

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  variant?: 'page' | 'compact';
  brand?: boolean;
  onBack?: () => void;
  right?: ReactNode;
}

export function AppHeader({
  title,
  subtitle,
  variant = 'page',
  brand = false,
  onBack,
  right,
}: AppHeaderProps) {
  const router = useRouter();

  if (variant === 'compact') {
    return (
      <View style={styles.compactRow}>
        <IconButton
          icon="arrow-left"
          size={22}
          iconColor={colors.ink}
          onPress={onBack ?? (() => router.back())}
          accessibilityLabel="Retour"
          style={styles.backButton}
        />
        <Text style={styles.compactTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.rightSlot}>{right}</View>
      </View>
    );
  }

  return (
    <View style={styles.pageContainer}>
      <View style={styles.pageTopRow}>
        {brand ? (
          <Image source={brandLogo} style={styles.logo} resizeMode="contain" />
        ) : (
          <View />
        )}
        <View style={styles.rightSlot}>{right}</View>
      </View>
      <Text style={styles.pageTitle}>{title}</Text>
      {subtitle ? <Text style={styles.pageSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

interface HeaderActionProps {
  label: string;
  icon?: string;
  onPress: () => void;
}

export function HeaderAction({ label, icon, onPress }: HeaderActionProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [styles.headerAction, pressed && styles.headerActionPressed]}
    >
      {icon ? <MaterialCommunityIcons name={icon as never} size={18} color={colors.brand} /> : null}
      <Text style={styles.headerActionLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pageContainer: {
    paddingTop: layout.xs,
    paddingBottom: layout.sm,
    gap: 2,
  },
  pageTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
    marginBottom: layout.xs,
  },
  logo: {
    width: 88,
    height: 31,
  },
  pageTitle: {
    ...type.pageTitle,
    color: colors.ink,
  },
  pageSubtitle: {
    ...type.body,
    color: colors.muted,
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingVertical: layout.xs,
  },
  backButton: {
    marginLeft: -8,
    marginRight: 0,
  },
  compactTitle: {
    ...type.sectionTitle,
    color: colors.ink,
    flex: 1,
  },
  rightSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.sm,
  },
  headerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: layout.touchTarget,
    paddingHorizontal: layout.xs,
  },
  headerActionPressed: {
    opacity: 0.6,
  },
  headerActionLabel: {
    ...type.label,
    color: colors.brand,
  },
});
