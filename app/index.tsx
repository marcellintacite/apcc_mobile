import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { colors } from '@/lib/design/tokens';
import { useAuthStore } from '@/store/auth-store';

const brandLogo = require('@/assets/images/apcc-brand.png');

export default function IndexScreen() {
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const isLoading = useAuthStore((state) => state.isLoading);

  if (!isLoading) {
    return <Redirect href={isLoggedIn ? '/(app)/(tabs)/sell' : '/(auth)/login'} />;
  }

  return (
    <View style={styles.container}>
      <Image source={brandLogo} style={styles.logo} resizeMode="contain" />
      <ActivityIndicator size="small" color={colors.brand} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    backgroundColor: colors.background,
  },
  logo: {
    width: 180,
    height: 64,
  },
});
