// "Your family" (D15): the family name and the home time zone (from the phone; "Change" lets you type another).
// Create the family runs the online-only RPC (§7), then adds the stage's children rows and keeps the stage's preset
// for ModulesProvider to switch on once the family has synced (presetStore). Offline the button says "Needs a
// connection" and what was typed stays.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useUserId } from '@/core/auth';
import { useStatus } from '@/core/db';
import { useTranslation } from '@/core/i18n';
import { usePresetStore } from '@/core/modules';
import { deviceTimeZone, parseTimeZoneId } from '@/core/time';
import { Banner, Button, Card, Text, TextField, spacing } from '@/ui';

import { OnboardingFrame } from '../components/OnboardingFrame';
import { TextLink } from '../components/TextLink';
import { useGoWhen } from '../components/useGoWhen';
import { familyErrorKey } from '../errors';
import { stageChildren } from '../flow';
import { useOnboardingStore } from '../onboardingStore';
import { getFamilyApi, useFamilyWrites } from '../repo';

export default function CreateFamilyScreen() {
  const { t } = useTranslation();
  const writes = useFamilyWrites(useUserId());
  const online = useStatus().connected;
  const draft = useOnboardingStore((state) => state.draft);
  const createdFamilyId = useOnboardingStore((state) => state.createdFamilyId);
  const setCreatedFamilyId = useOnboardingStore((state) => state.setCreatedFamilyId);
  const setPendingPreset = usePresetStore((state) => state.setPendingPreset);
  const goInvite = useGoWhen(createdFamilyId !== null, '/invite', 'replace');
  const [name, setName] = useState('');
  const [zone, setZone] = useState<string>(deviceTimeZone());
  const [changingZone, setChangingZone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const trimmed = name.trim();
  const zoneId = parseTimeZoneId(zone.trim());
  const valid = trimmed.length >= 1 && trimmed.length <= 60 && zoneId !== null;

  const create = async () => {
    if (!valid || zoneId === null) return;
    setBusy(true);
    setErrorKey(null);
    let familyId: string;
    try {
      familyId = await getFamilyApi().createFamily(trimmed, zoneId);
    } catch (error) {
      setErrorKey(familyErrorKey(error));
      setBusy(false);
      return;
    }
    // The family exists now. The children are local writes that upload in the background (§7); a failure here
    // leaves them to be added in Settings › Family rather than stopping the flow.
    try {
      for (const child of draft ? stageChildren(draft, t('onboarding.stage.unbornName')) : []) {
        await writes.addChild(familyId, child, zoneId);
      }
    } catch {
      console.warn('children not added');
    }
    if (draft) setPendingPreset(draft.stage);
    setCreatedFamilyId(familyId);
    setBusy(false);
    goInvite();
  };

  return (
    <OnboardingFrame
      step="create-family"
      title={t('onboarding.create.title')}
      subtitle={t('onboarding.create.subtitle')}
      footer={
        <Button
          label={online ? t('onboarding.create.submit') : t('settings.needsConnection')}
          onPress={create}
          disabled={busy || !valid || !online}
          testID="create-family-submit"
        />
      }
      testID="create-family-screen"
    >
      <Card>
        <TextField
          label={t('onboarding.create.nameLabel')}
          value={name}
          onChangeText={setName}
          maxLength={60}
          autoCapitalize="words"
          testID="create-family-name"
        />
        {changingZone ? (
          <TextField
            label={t('onboarding.create.zoneLabel')}
            error={zoneId === null ? t('onboarding.create.zoneInvalid') : null}
            value={zone}
            onChangeText={setZone}
            autoCapitalize="none"
            autoCorrect={false}
            testID="create-family-zone"
          />
        ) : (
          <View style={styles.kv}>
            <Text color="textMuted">{t('onboarding.create.zoneLabel')}</Text>
            <Text variant="label" testID="create-family-zone-shown">
              {zone}
            </Text>
          </View>
        )}
      </Card>
      <Text variant="caption" color="textMuted">
        {t('onboarding.create.zoneNote')}
      </Text>
      {changingZone ? null : (
        <TextLink
          label={t('onboarding.create.zoneChange')}
          onPress={() => setChangingZone(true)}
          testID="create-family-zone-change"
        />
      )}
      {errorKey ? <Banner tone="error" message={t(errorKey)} /> : null}
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
});
