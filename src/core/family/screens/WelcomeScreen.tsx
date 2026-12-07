// The first screen (D15, "hello" in ourfold-onboarding.html): the mark, the name, one line, and the two ways in.
// Signed out it leads to sign-in; signed in without a family (the "start" route) it leads straight on.
// Someone who arrived through an invite link and taps "Start a family" is asked once whether they meant to join.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { signOut, useAuthStore } from '@/core/auth';
import { useTranslation } from '@/core/i18n';
import { Banner, Button, FamilyMark, Screen, Text, spacing } from '@/ui';

import { useGoWhen } from '../components/useGoWhen';
import type { OnboardingIntent } from '../flow';
import { onboardingGuards } from '../flow';
import { useOnboardingFacts } from '../gate';
import { useInviteStore } from '../inviteStore';
import { useOnboardingStore } from '../onboardingStore';

export default function WelcomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const signedIn = useAuthStore((state) => state.status === 'signedIn');
  const linkCode = useInviteStore((state) => state.pendingCode);
  const setPendingCode = useInviteStore((state) => state.setPendingCode);
  const setIntent = useOnboardingStore((state) => state.setIntent);
  const facts = useOnboardingFacts();
  const guards = onboardingGuards(facts);
  const [askedJoin, setAskedJoin] = useState(false);
  const goStart = useGoWhen(guards['about-you'], '/about-you');
  const goJoin = useGoWhen(guards.join, '/join');

  const choose = (intent: OnboardingIntent) => {
    setIntent(intent);
    if (!signedIn) router.push('/sign-in');
    else if (intent === 'start') goStart();
    else goJoin();
  };

  const start = () => {
    if (linkCode !== null && !askedJoin) {
      setAskedJoin(true);
      return;
    }
    // Starting after all: the link's code no longer steers the flow towards joining.
    setPendingCode(null);
    choose('start');
  };

  return (
    <Screen testID="welcome-screen">
      <View style={styles.hello}>
        <FamilyMark label={t('onboarding.hello.mark')} size={88} />
        <Text variant="title" style={styles.center}>
          {t('onboarding.hello.title')}
        </Text>
        <Text color="textMuted" style={styles.center}>
          {t('onboarding.hello.tagline')}
        </Text>
      </View>
      {askedJoin ? <Banner message={t('onboarding.hello.joiningSomeone')} /> : null}
      <View style={styles.buttons}>
        {askedJoin ? (
          <Button label={t('onboarding.hello.useCode')} onPress={() => choose('join')} testID="welcome-use-code" />
        ) : null}
        <Button
          label={t('onboarding.hello.start')}
          variant={askedJoin ? 'secondary' : 'primary'}
          onPress={start}
          testID="welcome-start"
        />
        {askedJoin ? null : (
          <Button
            label={t('onboarding.hello.haveCode')}
            variant="secondary"
            onPress={() => choose('join')}
            testID="welcome-have-code"
          />
        )}
        {signedIn ? <Button label={t('family.signOut')} variant="ghost" onPress={() => void signOut()} /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hello: { alignItems: 'center', gap: spacing.md, paddingTop: spacing.xxl, paddingBottom: spacing.xl },
  center: { textAlign: 'center' },
  buttons: { gap: spacing.sm },
});
