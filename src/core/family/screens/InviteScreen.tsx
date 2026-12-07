// "Invite your partner" (D15), the last step of starting a family: a code made on the server (create_invite,
// online only), Share, and "Do this later" (or "Open Ourfold" once shared). The app opens once the new family
// has synced down; until then it says "Setting up your family…".
import { useEffect, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { useStatus } from '@/core/db';
import { useTranslation } from '@/core/i18n';
import { Banner, Button, Card, LoadingView, Text, spacing } from '@/ui';

import { OnboardingFrame } from '../components/OnboardingFrame';
import { familyErrorKey } from '../errors';
import { useOnboardingFacts } from '../gate';
import { useOnboardingStore } from '../onboardingStore';
import { getFamilyApi } from '../repo';

export default function InviteScreen() {
  const { t } = useTranslation();
  const online = useStatus().connected;
  const familyId = useOnboardingStore((state) => state.createdFamilyId);
  const resetFlow = useOnboardingStore((state) => state.reset);
  const { hasFamily } = useOnboardingFacts();
  const [code, setCode] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [shared, setShared] = useState(false);
  const [finishing, setFinishing] = useState(false);

  // One code once there's a connection.
  useEffect(() => {
    if (code !== null || !online || familyId === null) return;
    let active = true;
    getFamilyApi()
      .createInvite(familyId)
      .then((made) => {
        if (active) setCode(made);
      })
      .catch((error: unknown) => {
        if (active) setErrorKey(familyErrorKey(error));
      });
    return () => {
      active = false;
    };
  }, [online, familyId, code]);

  // Leaving the step hands over to the root guard, which opens Today once the family is on this phone.
  useEffect(() => {
    if (finishing && hasFamily) resetFlow();
  }, [finishing, hasFamily, resetFlow]);

  if (finishing) return <LoadingView label={t('common.loading')} message={t('onboarding.create.settingUp')} />;

  const share = async () => {
    if (code === null) return;
    try {
      await Share.share({ message: t('family.invite.shareMessage', { code, link: `ourfold://join/${code}` }) });
      setShared(true);
    } catch {
      // The share sheet failed to open; the code is still on screen.
    }
  };

  return (
    <OnboardingFrame
      step="invite"
      title={t('onboarding.invite.title')}
      subtitle={t('onboarding.invite.subtitle')}
      back={false}
      footer={
        <Button
          label={shared ? t('onboarding.invite.open') : t('onboarding.invite.later')}
          variant={shared ? 'primary' : 'secondary'}
          onPress={() => setFinishing(true)}
          testID="invite-done"
        />
      }
      testID="onboarding-invite-screen"
    >
      <Card>
        <View style={styles.code}>
          <Text variant="caption" color="textMuted">
            {t('onboarding.invite.codeLabel')}
          </Text>
          {code !== null ? (
            <Text variant="title" selectable accessibilityLabel={code.split('').join(' ')} testID="invite-code">
              {code}
            </Text>
          ) : (
            <Text color="textMuted">{online ? t('settings.invite.making') : t('settings.needsConnection')}</Text>
          )}
          <Text variant="caption" color="textMuted">
            {t('settings.invite.validity')}
          </Text>
        </View>
      </Card>
      <Button
        label={t('onboarding.invite.share')}
        onPress={() => void share()}
        disabled={code === null}
        testID="invite-share"
      />
      {errorKey ? <Banner tone="error" message={t(errorKey)} /> : null}
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  code: { alignItems: 'center', gap: spacing.xs },
});
