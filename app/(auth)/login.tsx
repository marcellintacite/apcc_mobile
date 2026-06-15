import { useState } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Image,
} from 'react-native';
import {
  Text,
  TextInput,
  Button,
  Card,
  HelperText,
  useTheme,
  ActivityIndicator,
  Snackbar,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/store/auth-store';
import { ApiError } from '@/lib/api-client';

export default function LoginScreen() {
  const theme = useTheme();
  const { setAuth } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // 2FA state
  const [requires2FA, setRequires2FA] = useState(false);
  const [tempToken, setTempToken] = useState('');
  const [code2FA, setCode2FA] = useState('');

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Veuillez entrer votre email et mot de passe.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await authService.login(email.trim(), password);

      // Handle 2FA
      if ((data as any).requiresTwoFactor) {
        setTempToken((data as any).tempToken);
        setRequires2FA(true);
        setLoading(false);
        return;
      }

      await setAuth(data.user, data.accessToken, data.refreshToken);
    } catch (e) {
      const msg =
        e instanceof ApiError
          ? e.message
          : 'Une erreur est survenue. Vérifiez votre connexion.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handle2FA = async () => {
    if (!code2FA.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await authService.verify2FA(tempToken, code2FA.trim());
      await setAuth(data.user, data.accessToken, data.refreshToken);
    } catch (e) {
      setError('Code invalide. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  const primaryColor = theme.colors.primary;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* Logo / Brand */}
          <View style={styles.logoSection}>
            <Image
              source={require('@/assets/images/logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text variant="headlineMedium" style={[styles.appName, { color: primaryColor }]}>
              Mobile POS
            </Text>
            <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
              Chargé de Vente — Connexion
            </Text>
          </View>

          {/* Login Card */}
          <Card style={styles.card} elevation={2}>
            <Card.Content style={styles.cardContent}>
              {!requires2FA ? (
                <>
                  <Text variant="titleMedium" style={{ marginBottom: 16, fontWeight: '600' }}>
                    Se connecter
                  </Text>

                  <TextInput
                    label="Email"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    left={<TextInput.Icon icon="email-outline" />}
                    mode="outlined"
                    style={styles.input}
                  />

                  <TextInput
                    label="Mot de passe"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    left={<TextInput.Icon icon="lock-outline" />}
                    right={
                      <TextInput.Icon
                        icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        onPress={() => setShowPassword((v) => !v)}
                      />
                    }
                    mode="outlined"
                    style={styles.input}
                    onSubmitEditing={handleLogin}
                    returnKeyType="go"
                  />

                  {!!error && (
                    <HelperText type="error" visible style={styles.errorText}>
                      {error}
                    </HelperText>
                  )}

                  <Button
                    mode="contained"
                    onPress={handleLogin}
                    loading={loading}
                    disabled={loading}
                    style={styles.button}
                    contentStyle={styles.buttonContent}
                    icon="login"
                  >
                    Connexion
                  </Button>
                </>
              ) : (
                <>
                  <Text variant="titleMedium" style={{ marginBottom: 8, fontWeight: '600' }}>
                    Vérification 2FA
                  </Text>
                  <Text variant="bodySmall" style={{ marginBottom: 16, color: theme.colors.onSurfaceVariant }}>
                    {"Entrez le code OTP envoyé à votre application d'authentification."}
                  </Text>

                  <TextInput
                    label="Code OTP"
                    value={code2FA}
                    onChangeText={setCode2FA}
                    keyboardType="number-pad"
                    maxLength={6}
                    left={<TextInput.Icon icon="shield-key-outline" />}
                    mode="outlined"
                    style={styles.input}
                    onSubmitEditing={handle2FA}
                  />

                  {!!error && (
                    <HelperText type="error" visible>
                      {error}
                    </HelperText>
                  )}

                  <Button
                    mode="contained"
                    onPress={handle2FA}
                    loading={loading}
                    disabled={loading}
                    style={styles.button}
                    contentStyle={styles.buttonContent}
                    icon="check-circle-outline"
                  >
                    Vérifier
                  </Button>

                  <Button
                    mode="text"
                    onPress={() => setRequires2FA(false)}
                    style={{ marginTop: 4 }}
                  >
                    Retour
                  </Button>
                </>
              )}
            </Card.Content>
          </Card>

          <Text variant="bodySmall" style={styles.footer}>
            APCC SARLU © 2026 — Système de Vente Mobile
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 24,
  },
  logoSection: {
    alignItems: 'center',
    gap: 8,
  },
  logo: {
    width: 100,
    height: 100,
    marginBottom: 8,
  },
  appName: {
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  card: {
    borderRadius: 16,
  },
  cardContent: {
    padding: 8,
    gap: 4,
  },
  input: {
    marginBottom: 8,
  },
  errorText: {
    marginBottom: 4,
  },
  button: {
    marginTop: 12,
    borderRadius: 12,
  },
  buttonContent: {
    paddingVertical: 6,
  },
  footer: {
    textAlign: 'center',
    opacity: 0.5,
  },
});
