// Joins a family with an invite code (online-only RPC). The code can come from a deep link.
import { useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { Banner, Button, LoadingView, Screen, Text, TextField } from '@/ui';

import { isWellFormedInviteCode, normalizeInviteCode } from '../api';
import { familyErrorKey } from '../errors';
import { useInviteStore } from '../inviteStore';
import { getFamilyApi } from '../repo';

export default function JoinFamilyScreen() {
  const { t } = useTranslation();
  const pendingCode = useInviteStore((state) => state.pendingCode);
  const setPendingCode = useInviteStore((state) => state.setPendingCode);
  const [code, setCode] = useState(pendingCode ?? '');
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const normalized = normalizeInviteCode(code);
  const valid = isWellFormedInviteCode(normalized);

  const join = async () => {
    if (!valid) return;
    setBusy(true);
    setErrorKey(null);
    try {
      await getFamilyApi().acceptInvite(normalized);
      setPendingCode(null);
      setJoined(true);
    } catch (error) {
      setErrorKey(familyErrorKey(error));
    } finally {
      setBusy(false);
    }
  };

  if (joined) return <LoadingView label={t('common.loading')} message={t('onboarding.join.joining')} />;

  return (
    <Screen>
      <Text variant="title">{t('onboarding.join.title')}</Text>
      <Text color="textMuted">{t('onboarding.join.intro')}</Text>
      <TextField
        label={t('onboarding.join.codeLabel')}
        value={code}
        onChangeText={setCode}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        maxLength={9}
        returnKeyType="join"
        onSubmitEditing={join}
        testID="join-code"
      />
      <Button label={t('onboarding.join.submit')} onPress={join} disabled={busy || !valid} />
      {errorKey ? <Banner tone="error" message={t(errorKey)} /> : null}
    </Screen>
  );
}
