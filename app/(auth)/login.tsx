import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';

import { Screen } from '@/components/ui/screen';
import { Card } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { AppButton } from '@/components/ui/buttons';
import { InfoBanner } from '@/components/ui/info-banner';
import { colors, layout, type } from '@/lib/design/tokens';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/store/auth-store';
import { ApiError } from '@/lib/api-client';

const brandLogo = require('@/assets/images/apcc-brand.png');

export default function LoginScreen() {
  const setAuth = useAuthStore((s) => s.setAuth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [requires2FA, setRequires2FA] = useState(false);
  const [tempToken, setTempToken] = useState('');
  const [code2FA, setCode2FA] = useState('');

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Veuillez entrer votre e-mail et votre mot de passe.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await authService.login(email.trim(), password);
      if ('requiresTwoFactor' in data) {
        setTempToken(data.tempToken);
        setRequires2FA(true);
        return;
      }
      await setAuth(data.user, data.accessToken, data.refreshToken);
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : 'Connexion impossible. Vérifiez votre réseau et réessayez.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handle2FA = async () => {
    if (!code2FA.trim()) {
      setError('Saisissez le code de vérification.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await authService.verify2FA(tempToken, code2FA.trim());
      await setAuth(data.user, data.accessToken, data.refreshToken);
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : 'Connexion impossible. Vérifiez votre réseau et réessayez.',
      );
    } finally {
      setLoading(false);
    }
  };

  const backToLogin = () => {
    setRequires2FA(false);
    setCode2FA('');
    setError('');
  };

  return (
    <Screen
      scroll
      edges={['top', 'bottom']}
      style={styles.root}
      contentStyle={styles.content}
    >
      <View style={styles.header}>
        <Image source={brandLogo} style={styles.logo} resizeMode="contain" />
        <Text style={styles.title}>Connexion vendeur</Text>
        <Text style={styles.subtitle}>
          {requires2FA
            ? 'Vérifiez votre identité pour accéder à votre dépôt.'
            : 'Accédez à votre dépôt APCC.'}
        </Text>
      </View>

      <Card style={styles.card}>
        {!requires2FA ? (
          <>
            <FormField
              label="Adresse e-mail"
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                if (error) setError('');
              }}
              placeholder="vendeur@apcc.cd"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              returnKeyType="next"
            />
            <FormField
              label="Mot de passe"
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                if (error) setError('');
              }}
              placeholder="Votre mot de passe"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="password"
              returnKeyType="go"
              onSubmitEditing={handleLogin}
              trailing={
                <Pressable
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                  }
                >
                  <MaterialCommunityIcons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.muted}
                  />
                </Pressable>
              }
            />
            {error ? <InfoBanner tone="error" message={error} /> : null}
            <AppButton
              label="Se connecter"
              icon="login"
              onPress={handleLogin}
              loading={loading}
            />
          </>
        ) : (
          <>
            <View style={styles.twoFAHead}>
              <View style={styles.twoFAIcon}>
                <MaterialCommunityIcons
                  name="shield-key-outline"
                  size={22}
                  color={colors.brand}
                />
              </View>
              <Text style={styles.twoFATitle}>Vérification en deux étapes</Text>
            </View>
            <Text style={styles.twoFABody}>
              Saisissez le code à 6 chiffres généré par votre application d’authentification.
            </Text>
            <FormField
              label="Code de vérification"
              value={code2FA}
              onChangeText={(value) => {
                setCode2FA(value.replace(/[^0-9]/g, ''));
                if (error) setError('');
              }}
              placeholder="000000"
              keyboardType="number-pad"
              maxLength={6}
              returnKeyType="done"
              onSubmitEditing={handle2FA}
            />
            {error ? <InfoBanner tone="error" message={error} /> : null}
            <AppButton
              label="Vérifier"
              icon="check-circle-outline"
              onPress={handle2FA}
              loading={loading}
            />
            <AppButton
              label="Revenir à la connexion"
              variant="text"
              onPress={backToLogin}
              disabled={loading}
            />
          </>
        )}
      </Card>

      <Text style={styles.footer}>APCC SARLU · Application de vente</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.white,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: layout['2xl'],
    paddingVertical: layout['3xl'],
    gap: layout['2xl'],
  },
  header: {
    gap: layout.sm,
  },
  logo: {
    width: 172,
    height: 61,
    marginBottom: layout.sm,
    alignSelf: 'flex-start',
  },
  title: {
    ...type.pageTitle,
    fontSize: 28,
    lineHeight: 34,
    color: colors.ink,
  },
  subtitle: {
    ...type.body,
    color: colors.muted,
  },
  card: {
    padding: layout.xl,
    gap: layout.lg,
  },
  twoFAHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: layout.sm,
  },
  twoFAIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  twoFATitle: {
    ...type.sectionTitle,
    color: colors.ink,
  },
  twoFABody: {
    ...type.body,
    color: colors.muted,
  },
  footer: {
    ...type.caption,
    textAlign: 'center',
    color: colors.muted,
  },
});
