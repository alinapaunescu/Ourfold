import { Redirect } from 'expo-router';
import { useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { Banner, Button, Screen, Text, TextField } from '@/ui';

import { normalizeCode, sendEmailCode, verifyEmailCode } from '../email';
import type { AuthErrorCode } from '../errors';
import { useAuthStore } from '../store';

export default function VerifyCodeScreen() {
  const { t } = useTranslation();
  const email = useAuthStore((state) => state.pendingEmail);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AuthErrorCode | null>(null);
  const [resent, setResent] = useState(false);

  if (email === null) return <Redirect href="/sign-in" />;

  const verify = async () => {
    const normalized = normalizeCode(code);
    if (normalized === null) {
      setError('codeInvalid');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await verifyEmailCode(email, normalized);
    setBusy(false);
    // On success the auth listener flips the root guard; nothing to navigate here.
    if (!result.ok) setError(result.error);
  };

  const resend = async () => {
    setBusy(true);
    setError(null);
    const result = await sendEmailCode(email);
    setBusy(false);
    if (result.ok) setResent(true);
    else setError(result.error);
  };

  return (
    <Screen>
      <Text variant="title">{t('auth.verify.title')}</Text>
      <Text color="textMuted">{t('auth.verify.intro', { email })}</Text>
      <TextField
        label={t('auth.verify.codeLabel')}
        value={code}
        onChangeText={setCode}
        inputMode="numeric"
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={10}
        returnKeyType="done"
        onSubmitEditing={verify}
        testID="verify-code"
      />
      <Button label={t('auth.verify.submit')} onPress={verify} disabled={busy || code.trim() === ''} />
      <Button label={t('auth.verify.resend')} variant="ghost" onPress={resend} disabled={busy} />
      {resent ? <Banner message={t('auth.verify.resent')} /> : null}
      {error ? <Banner tone="error" message={t(`auth.error.${error}`)} /> : null}
    </Screen>
  );
}
