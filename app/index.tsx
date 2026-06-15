import { View, StyleSheet } from 'react-native';
import { ActivityIndicator, Text, useTheme } from 'react-native-paper';

// This screen is the root "/" route.
// The AuthGuard in _layout.tsx will immediately redirect away from here
// (to login or to the POS), so users should never actually see this screen
// for more than a fraction of a second.
export default function IndexScreen() {
  const theme = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.logoCircle, { backgroundColor: theme.colors.primary }]}>
        <Text style={styles.logoText}>APCC</Text>
      </View>
      <ActivityIndicator
        size="large"
        color={theme.colors.primary}
        style={{ marginTop: 24 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 1,
  },
});
