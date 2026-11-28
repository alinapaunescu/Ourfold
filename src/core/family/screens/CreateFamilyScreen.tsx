// Creates the family on the server (online-only RPC, §7). The root guard opens the app as soon as the new
// membership has synced down, usually within a few seconds.
import { useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { deviceTimeZone, parseTimeZoneId } from '@/core/time';
import { Banner, Button, LoadingView, Screen, Text, TextField } from '@/ui';

import { familyErrorKey } from '../errors';
import { getFamilyApi } from '../repo';

export default function CreateFamilyScreen() {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [zone, setZone] = useState<string>(deviceTimeZone());
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const trimmed = name.trim();
  const zoneValid = parseTimeZoneId(zone.trim()) !== null;
  const valid = trimmed.length >= 1 && trimmed.length <= 60 && zoneValid;

  const create = async () => {
    if (!valid) return;
    setBusy(true);
    setErrorKey(null);
    try {
      await getFamilyApi().createFamily(trimmed, zone.trim());
      setCreated(true);
    } catch (error) {
      setErrorKey(familyErrorKey(error));
    } finally {
      setBusy(false);
    }
  };

  if (created) return <LoadingView label={t('common.loading')} message={t('onboarding.create.settingUp')} />;

  return (
    <Screen>
      <Text variant="title">{t('onboarding.create.title')}</Text>
      <TextField
        label={t('onboarding.create.nameLabel')}
        hint={t('onboarding.create.nameHint')}
        value={name}
        onChangeText={setName}
        maxLength={60}
        testID="create-family-name"
      />
      <TextField
        label={t('onboarding.create.zoneLabel')}
        hint={t('onboarding.create.zoneHint')}
        error={zoneValid ? null : t('onboarding.create.zoneInvalid')}
        value={zone}
        onChangeText={setZone}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Button label={t('onboarding.create.submit')} onPress={create} disabled={busy || !valid} />
      {errorKey ? <Banner tone="error" message={t(errorKey)} /> : null}
    </Screen>
  );
}
