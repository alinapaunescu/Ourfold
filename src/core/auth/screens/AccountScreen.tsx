// Settings → Account → Sign-in methods: link Google or an email address to this account, so the same
// account can be used on another phone (Supabase manual identity linking, Phase 3 task 2).
import { useCallback, useEffect, useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { Banner, Button, Card, Screen, Text, TextField } from '@/ui';

import { listSignInMethods, type SignInMethod } from '../account';
import { linkEmail, normalizeEmail } from '../email';
import type { AuthErrorCode } from '../errors';
import { linkGoogle } from '../google';

type Notice = { kind: 'error'; code: AuthErrorCode } | { kind: 'info'; key: string } | null;

export default function AccountScreen() {
  const { t } = useTranslation();
  const [methods, setMethods] = useState<SignInMethod[] | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const refresh = useCallback(async () => {
    setMethods(await listSignInMethods());
  }, []);

  useEffect(() => {
    let active = true;
    void listSignInMethods().then((found) => {
      if (active) setMethods(found);
    });
    return () => {
      active = false;
    };
  }, []);

  const addGoogle = async () => {
    setBusy(true);
    setNotice(null);
    const result = await linkGoogle();
    setBusy(false);
    if (result.ok) {
      setNotice({ kind: 'info', key: 'account.googleLinked' });
      await refresh();
    } else if (result.error !== 'cancelled') {
      setNotice({ kind: 'error', code: result.error });
    }
  };

  const addEmail = async () => {
    const normalized = normalizeEmail(email);
    if (normalized === null) {
      setNotice({ kind: 'error', code: 'emailInvalid' });
      return;
    }
    setBusy(true);
    setNotice(null);
    const result = await linkEmail(normalized);
    setBusy(false);
    setNotice(result.ok ? { kind: 'info', key: 'account.emailSent' } : { kind: 'error', code: result.error });
  };

  const has = (method: SignInMethod) => methods?.includes(method) ?? false;

  return (
    <Screen edges={['bottom']}>
      <Text color="textMuted">{t('account.intro')}</Text>
      <Card>
        <Text variant="heading">{t('account.methods')}</Text>
        {methods === null ? (
          <Text color="textMuted">{t('common.loading')}</Text>
        ) : (
          (['google', 'email', 'apple'] as const)
            .filter(has)
            .map((method) => <Text key={method}>{t(`account.method.${method}`)}</Text>)
        )}
      </Card>
      {methods !== null && !has('google') ? (
        <Button label={t('account.addGoogle')} variant="secondary" onPress={addGoogle} disabled={busy} />
      ) : null}
      {methods !== null && !has('email') ? (
        <Card>
          <TextField
            label={t('account.emailLabel')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            inputMode="email"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <Button
            label={t('account.addEmail')}
            variant="secondary"
            onPress={addEmail}
            disabled={busy || email.trim() === ''}
          />
        </Card>
      ) : null}
      {notice?.kind === 'error' ? <Banner tone="error" message={t(`auth.error.${notice.code}`)} /> : null}
      {notice?.kind === 'info' ? <Banner message={t(notice.key)} /> : null}
    </Screen>
  );
}
