// "About you" (D15): your name and colour, which the family sees. When joining, the colours other members already
// wear are shown with their names and can't be picked (D12's rule), and the first free colour is offered.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useUserId } from '@/core/auth';
import { useTranslation } from '@/core/i18n';
import { Banner, Button, ColorSwatches, Text, TextField, memberColors, spacing } from '@/ui';

import { OnboardingFrame } from '../components/OnboardingFrame';
import { useGoWhen } from '../components/useGoWhen';
import { useOnboardingFacts } from '../gate';
import { useActiveFamily, useFamilyWrites, useMembers, useMyProfile } from '../repo';
import { useColorNames } from './useColorNames';

export default function AboutYouScreen() {
  const { t } = useTranslation();
  const userId = useUserId();
  const profile = useMyProfile(userId);
  const { family } = useActiveFamily(userId);
  const { rows: members } = useMembers(family?.id ?? '');
  const writes = useFamilyWrites(userId);
  const colorNames = useColorNames();
  const facts = useOnboardingFacts();
  const [name, setName] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const goNext = useGoWhen(facts.hasProfile, '/consent');

  const taken = new Map<string, string>();
  for (const member of family ? members : []) {
    if (member.user_id !== userId && member.color) taken.set(member.color.toUpperCase(), member.display_name ?? '');
  }
  const ownColor = profile?.color && !taken.has(profile.color.toUpperCase()) ? profile.color : null;
  const firstFree = memberColors.find((option) => !taken.has(option.toUpperCase())) ?? memberColors[0];
  const shownName = name ?? profile?.display_name ?? '';
  const shownColor = color ?? ownColor ?? firstFree;
  const valid = shownName.trim().length >= 1 && shownName.trim().length <= 50;

  const next = async () => {
    if (!valid) return;
    setError(false);
    try {
      await writes.updateProfile(shownName, shownColor);
      goNext();
    } catch {
      setError(true);
    }
  };

  return (
    <OnboardingFrame
      step="about-you"
      title={t('onboarding.you.title')}
      subtitle={t('onboarding.you.subtitle')}
      // Joining: the family is already joined, so there's nothing to go back to.
      back={!facts.hasFamily}
      footer={
        <Button label={t('common.continue')} onPress={next} disabled={!valid} testID="about-you-next" />
      }
      testID="about-you-screen"
    >
      <TextField
        label={t('onboarding.you.nameLabel')}
        value={shownName}
        onChangeText={setName}
        maxLength={50}
        autoComplete="name"
        textContentType="givenName"
        autoCapitalize="words"
        testID="about-you-name"
      />
      <View style={styles.block}>
        <Text variant="label">{t('onboarding.you.colorLabel')}</Text>
        <ColorSwatches
          label={t('onboarding.you.colorLabel')}
          value={shownColor}
          onChange={setColor}
          colorNames={colorNames}
          taken={taken}
          takenLabel={(colorName, owner) => t('settings.you.takenLabel', { color: colorName, name: owner })}
        />
        <Text variant="caption" color="textMuted">
          {t('onboarding.you.colorNote')}
        </Text>
      </View>
      {error ? <Banner tone="error" message={t('common.saveFailed')} /> : null}
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
});
