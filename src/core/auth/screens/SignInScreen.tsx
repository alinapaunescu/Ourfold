import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { Banner, Button, Screen, ScreenHeader, Text, TextField } from '@/ui';

import { normalizeEmail, sendEmailCode } from '../email';
import type { AuthErrorCode } from '../errors';
import { signInWithGoogle } from '../google';
import { useAuthStore } from '../store';

// Sign in with Apple belongs here on iPhone (Platform.OS === 'ios'). It is deferred until the Apple
// Developer account exists (docs/progress.md, Android-first); it is never shown on Android (R37).

export default function SignInScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  // Arrived through an invite link (D15): "Sign in to join".
  const { join } = useLocalSearchParams<{ join?: string }>();
  const setPendingEmail = useAuthStore((state) => state.setPendingEmail);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AuthErrorCode | null>(null);

  const google = async () => {
    setBusy(true);
    setError(null);
    const result = await signInWithGoogle();
    setBusy(false);
    if (!result.ok && result.error !== 'cancelled') setError(result.error);
  };

  const sendCode = async () => {
    const normalized = normalizeEmail(email);
    if (normalized === null) {
      setError('emailInvalid');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await sendEmailCode(normalized);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setPendingEmail(normalized);
    router.push('/verify-code');
  };

  return (
    <Screen>
      <ScreenHeader
        title={join === '1' ? t('auth.signIn.titleJoin') : t('auth.signIn.title')}
        subtitle={t('auth.signIn.intro')}
        back={{
          label: t('common.back'),
          onPress: () => (router.canGoBack() ? router.back() : router.replace('/welcome')),
        }}
      />
      <Button label={t('auth.signIn.google')} onPress={google} disabled={busy} testID="sign-in-google" />
      <Text variant="caption" color="textMuted">
        {t('auth.signIn.or')}
      </Text>
      <TextField
        label={t('auth.signIn.emailLabel')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        inputMode="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={sendCode}
        testID="sign-in-email"
      />
      <Button
        label={t('auth.signIn.sendCode')}
        variant="secondary"
        onPress={sendCode}
        disabled={busy || email.trim() === ''}
        testID="sign-in-send-code"
      />
      {error ? <Banner tone="error" message={t(`auth.error.${error}`)} /> : null}
      <Text variant="caption" color="textMuted">
        {t('auth.signIn.sameAccount')}
      </Text>
    </Screen>
  );
}
