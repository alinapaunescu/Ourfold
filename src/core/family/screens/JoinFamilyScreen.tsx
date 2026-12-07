// "Enter your invite code" (D15). Six characters, upper-cased as typed; O, 0, I or 1 is pointed out straight away.
// Continue asks the server who is behind the code (preview_invite) without joining; "Join Sam's family?" follows.
// Wrong, expired and used codes get the same words, so codes can't be guessed. A link's code is filled in.
import { useState } from 'react';

import { useStatus } from '@/core/db';
import { useTranslation } from '@/core/i18n';
import { Banner, Button, Card, Text, TextField } from '@/ui';

import { FamilyApiError, isWellFormedInviteCode } from '../api';
import { OnboardingFrame } from '../components/OnboardingFrame';
import { useGoWhen } from '../components/useGoWhen';
import { joinErrorKey, typedInviteCode } from '../errors';
import { useInviteStore } from '../inviteStore';
import { useOnboardingStore } from '../onboardingStore';
import { getFamilyApi } from '../repo';

export default function JoinFamilyScreen() {
  const { t } = useTranslation();
  const online = useStatus().connected;
  const linkCode = useInviteStore((state) => state.pendingCode);
  const setLinkCode = useInviteStore((state) => state.setPendingCode);
  const setIntent = useOnboardingStore((state) => state.setIntent);
  const preview = useOnboardingStore((state) => state.preview);
  const setPreview = useOnboardingStore((state) => state.setPreview);
  const goConfirm = useGoWhen(preview !== null, '/join-confirm');
  const [code, setCode] = useState(linkCode ?? preview?.code ?? '');
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const typed = typedInviteCode(code);
  const valid = isWellFormedInviteCode(code);

  const check = async () => {
    if (!valid) return;
    setBusy(true);
    setErrorKey(null);
    try {
      setPreview({ code, preview: await getFamilyApi().previewInvite(code) });
      goConfirm();
    } catch (error) {
      setErrorKey(joinErrorKey(error instanceof FamilyApiError ? error.code : 'unexpected'));
    } finally {
      setBusy(false);
    }
  };

  const shownError = typed.lookalike ? t('onboarding.join.lookalike') : errorKey ? t(errorKey) : null;

  return (
    <OnboardingFrame
      step="join"
      title={t('onboarding.join.title')}
      subtitle={t('onboarding.join.subtitle')}
      // Signed in straight onto this screen: Back returns to the two ways in.
      onBackWithoutHistory={() => {
        setLinkCode(null);
        setIntent(null);
      }}
      footer={
        <Button
          label={online ? t('common.continue') : t('settings.needsConnection')}
          onPress={check}
          disabled={busy || !valid || !online}
          testID="join-continue"
        />
      }
      testID="join-screen"
    >
      <Card>
        <TextField
          label={t('onboarding.join.codeLabel')}
          value={code}
          onChangeText={(value) => {
            setCode(typedInviteCode(value).code);
            setErrorKey(null);
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          maxLength={6}
          returnKeyType="go"
          onSubmitEditing={check}
          testID="join-code"
        />
      </Card>
      {shownError ? <Banner tone="error" message={shownError} /> : null}
      <Text variant="caption" color="textMuted">
        {t('onboarding.join.note')}
      </Text>
    </OnboardingFrame>
  );
}

