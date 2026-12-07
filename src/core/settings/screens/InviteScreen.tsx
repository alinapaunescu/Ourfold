// Settings › Family › Invite your partner (D12, ourfold-settings.html "invite"): a 6-character code made on the
// server (create_invite, online only), "Valid for 72 hours · works once", Share, and New code (the old one stops
// working on the server only once it is used or expires; a new code is simply another invite).
import { useEffect, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import { familyErrorKey } from '@/core/family/errors';
import { getFamilyApi } from '@/core/family/repo';
import { Banner, Button, Card, ModuleScreen, Text, announce, spacing } from '@/ui';

import { useIsOnline, useSettingsFamily } from '../useSettingsFamily';

export default function InviteScreen() {
  const { t } = useTranslation();
  const { family } = useSettingsFamily();
  const online = useIsOnline();
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const familyId = family?.id ?? null;

  const newCode = async () => {
    if (familyId === null) return;
    setBusy(true);
    setErrorKey(null);
    try {
      setCode(await getFamilyApi().createInvite(familyId));
      announce(t('settings.invite.newCodeDone'));
    } catch (error) {
      setErrorKey(familyErrorKey(error));
    } finally {
      setBusy(false);
    }
  };

  // One code when the screen opens with a connection (and again if it opened offline, once it reconnects).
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

  const share = () => {
    if (code === null) return;
    void Share.share({ message: t('family.invite.shareMessage', { code, link: `ourfold://join/${code}` }) });
  };

  return (
    <ModuleScreen
      title={t('settings.invite.title')}
      subtitle={t('settings.invite.subtitle')}
      isTabRoot={false}
      edges={['bottom']}
      testID="invite-screen"
    >
      <Card>
        <Text variant="caption" color="textMuted">
          {t('settings.invite.codeLabel')}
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
      </Card>
      <View style={styles.actions}>
        <Button
          label={t('settings.invite.share')}
          onPress={share}
          disabled={code === null}
          testID="invite-share"
        />
        <Button
          label={online ? t('settings.invite.newCode') : t('settings.needsConnection')}
          variant="secondary"
          onPress={() => void newCode()}
          disabled={!online || busy}
          testID="invite-new"
        />
      </View>
      <Text color="textMuted">{t('settings.invite.explain')}</Text>
      {errorKey ? <Banner tone="error" message={t(errorKey)} /> : null}
    </ModuleScreen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
});
