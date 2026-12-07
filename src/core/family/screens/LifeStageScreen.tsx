// "Where is your family right now?" (D15): four life stages, each asking only what it needs. Expecting: the due
// date. Baby is here: the name and birth date, optionally the due date (for corrected age) and a second baby.
// Trying: a privacy note. Family with kids: children come later. "Turns on:" names the modules the stage's preset
// switches on, from the registry. Nothing is saved here: Create the family does it all (CreateFamilyScreen).
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { PRESET_MODULES, useTodayOn } from '@/core/modules';
import { addDays, deviceTimeZone, isPreterm, systemClock } from '@/core/time';
import { Button, Card, DateField, OptionCard, Text, TextField, spacing } from '@/ui';

import { OnboardingFrame } from '../components/OnboardingFrame';
import { useOnboardingRegistry } from '../components/OnboardingStack';
import { TextLink } from '../components/TextLink';
import { ONBOARDING_STAGES, emptyDraft, stageReady, type OnboardingStage, type StageDraft } from '../flow';
import { useOnboardingStore } from '../onboardingStore';

export default function LifeStageScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const registry = useOnboardingRegistry();
  const saved = useOnboardingStore((state) => state.draft);
  const setDraftInStore = useOnboardingStore((state) => state.setDraft);
  const today = useTodayOn(systemClock, deviceTimeZone());
  const [draft, setDraft] = useState<StageDraft>(saved ?? emptyDraft('newBaby'));
  const [early, setEarly] = useState(draft.babyDueDate !== null);

  const update = (change: Partial<StageDraft>) => setDraft((current) => ({ ...current, ...change }));
  const choose = (stage: OnboardingStage) => setDraft((current) => ({ ...current, stage }));

  const wanted = new Set<string>(PRESET_MODULES[draft.stage]);
  const turnsOn = registry
    .filter((manifest) => manifest.scope === 'always-on' || wanted.has(manifest.id))
    .map((manifest) => t(manifest.nameKey))
    .join(', ');

  const next = () => {
    if (!stageReady(draft)) return;
    setDraftInStore(draft);
    router.push('/create-family');
  };

  const babyName = draft.babyName.trim() || t('onboarding.stage.yourBaby');

  return (
    <OnboardingFrame
      step="life-stage"
      title={t('onboarding.stage.title')}
      subtitle={t('onboarding.stage.subtitle')}
      footer={
        <Button label={t('common.continue')} onPress={next} disabled={!stageReady(draft)} testID="stage-next" />
      }
      testID="life-stage-screen"
    >
      <View accessibilityRole="radiogroup" style={styles.options}>
        {ONBOARDING_STAGES.map((stage) => (
          <OptionCard
            key={stage}
            title={t(`onboarding.stage.${stage}.title`)}
            description={t(`onboarding.stage.${stage}.line`)}
            selected={draft.stage === stage}
            onPress={() => choose(stage)}
            testID={`stage-${stage}`}
          />
        ))}
      </View>

      {draft.stage === 'ttc' ? <Text color="textMuted">{t('onboarding.stage.ttcNote')}</Text> : null}

      {draft.stage === 'expecting' ? (
        <>
          <Card>
            <DateField
              label={t('onboarding.stage.dueDate')}
              value={draft.dueDate}
              onChange={(dueDate) => update({ dueDate })}
              placeholder={t('children.notSet')}
              initial={addDays(today, 140)}
              minimum={addDays(today, -21)}
              maximum={addDays(today, 300)}
              testID="stage-due-date"
            />
          </Card>
          <Text variant="caption" color="textMuted">
            {t('onboarding.stage.dueDateNote')}
          </Text>
        </>
      ) : null}

      {draft.stage === 'newBaby' ? (
        <>
          <Card>
            <TextField
              label={t('onboarding.stage.babyName')}
              value={draft.babyName}
              onChangeText={(value) => update({ babyName: value })}
              maxLength={60}
              autoCapitalize="words"
              testID="stage-baby-name"
            />
            <DateField
              label={t('onboarding.stage.birthDate')}
              value={draft.birthDate}
              onChange={(birthDate) => update({ birthDate })}
              placeholder={t('children.notSet')}
              initial={today}
              minimum={addDays(today, -3 * 366)}
              maximum={today}
              testID="stage-birth-date"
            />
            {early ? (
              <DateField
                label={t('onboarding.stage.dueDate')}
                value={draft.babyDueDate}
                onChange={(babyDueDate) => update({ babyDueDate })}
                placeholder={t('children.notSet')}
                clearLabel={t('common.clear')}
                initial={draft.birthDate ?? today}
                minimum={addDays(draft.birthDate ?? today, -30)}
                maximum={addDays(draft.birthDate ?? today, 140)}
                testID="stage-baby-due-date"
              />
            ) : null}
            {draft.secondName !== null ? (
              <TextField
                label={t('onboarding.stage.secondName')}
                value={draft.secondName}
                onChangeText={(value) => update({ secondName: value })}
                maxLength={60}
                autoCapitalize="words"
                testID="stage-second-name"
              />
            ) : null}
          </Card>
          {early && draft.birthDate !== null && draft.babyDueDate !== null ? (
            <Text variant="caption" color="textMuted" testID="stage-early-note">
              {isPreterm(draft.birthDate, draft.babyDueDate)
                ? t('onboarding.stage.earlyCorrected', { name: babyName })
                : t('onboarding.stage.earlyNotNeeded')}
            </Text>
          ) : null}
          <View style={styles.links}>
            {early ? null : (
              <TextLink
                label={t('onboarding.stage.addDueDate')}
                onPress={() => setEarly(true)}
                testID="stage-add-due-date"
              />
            )}
            {draft.secondName !== null ? null : (
              <TextLink
                label={t('onboarding.stage.addTwin')}
                onPress={() => update({ secondName: '' })}
                testID="stage-add-twin"
              />
            )}
          </View>
        </>
      ) : null}

      {draft.stage === 'familyWithKids' ? (
        <Text color="textMuted">{t('onboarding.stage.kidsNote')}</Text>
      ) : null}

      <Text variant="caption" color="textMuted" testID="stage-turns-on">
        {t('onboarding.stage.turnsOn', { modules: turnsOn })}
      </Text>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  options: { gap: spacing.sm },
  links: { alignSelf: 'stretch' },
});
