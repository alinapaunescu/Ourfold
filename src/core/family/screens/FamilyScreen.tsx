// The Settings tab (D4: the old Family tab under its new name; D12 redesigns it): members, invite, children,
// account, sign out. The sync status sits in its header.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, View } from 'react-native';

import { signOut, useUserId } from '@/core/auth';
import { usePendingUploads } from '@/core/db';
import { SyncStatusBadge } from '@/core/db/SyncStatusBadge';
import { useTranslation } from '@/core/i18n';
import { ReminderTimingCard } from '@/core/notifications';
import { formatCalendarDate, parseCalendarDate } from '@/core/time';
import {
  Banner,
  Button,
  Card,
  LoadingView,
  Screen,
  ScreenHeader,
  Text,
  minTouchTarget,
  radii,
  sizes,
  spacing,
  useTheme,
} from '@/ui';

import { familyErrorKey } from '../errors';
import { getFamilyApi, useActiveFamily, useChildren, useMembers, type Child } from '../repo';

function childDates(child: Child, t: (key: string, options: Record<string, unknown>) => string): string {
  const born = child.birth_date ? parseCalendarDate(child.birth_date) : null;
  const due = child.due_date ? parseCalendarDate(child.due_date) : null;
  if (born) return t('children.born', { date: formatCalendarDate(born) });
  if (due) return t('children.due', { date: formatCalendarDate(due) });
  return '';
}

export default function FamilyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const userId = useUserId();
  const { family } = useActiveFamily(userId);
  const { rows: members } = useMembers(family?.id ?? '');
  const { rows: children } = useChildren(family?.id ?? '');
  const pendingUploads = usePendingUploads();
  const [invite, setInvite] = useState<string | null>(null);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  if (!family) return <LoadingView label={t('common.loading')} />;
  const canInvite = family.role === 'owner' || family.role === 'adult';

  const createInvite = async () => {
    setInviteBusy(true);
    setErrorKey(null);
    try {
      setInvite(await getFamilyApi().createInvite(family.id));
    } catch (error) {
      setErrorKey(familyErrorKey(error));
    } finally {
      setInviteBusy(false);
    }
  };

  const shareInvite = (code: string) => {
    void Share.share({
      message: t('family.invite.shareMessage', { code, link: `ourfold://join/${code}` }),
    });
  };

  const confirmSignOut = () => {
    if (pendingUploads === 0) {
      void signOut();
      return;
    }
    Alert.alert(t('family.signOutPendingTitle'), t('family.signOutPendingBody', { count: pendingUploads }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('family.signOut'), style: 'destructive', onPress: () => void signOut() },
    ]);
  };

  return (
    <Screen edges={['top']} testID="settings-screen">
      <ScreenHeader title={t('tabs.settings')} right={<SyncStatusBadge />} testID="settings-header" />
      <View>
        <Text variant="title">{family.name}</Text>
        <Text variant="caption" color="textMuted">
          {t('family.homeZone', { zone: family.home_timezone })}
        </Text>
      </View>

      <Card>
        <Text variant="heading">{t('family.members')}</Text>
        {members.map((member) => (
          <View key={member.id} style={styles.row}>
            <View style={[styles.dot, { backgroundColor: member.color ?? colors.border }]} />
            <Text>
              {member.user_id === userId
                ? t('family.you', { name: member.display_name || t('family.unnamed') })
                : member.display_name || t('family.unnamed')}
            </Text>
            <Text variant="caption" color="textMuted">
              {t(`family.role.${member.role}`)}
            </Text>
          </View>
        ))}
        {canInvite && invite === null ? (
          <Button
            label={t('family.invite.create')}
            variant="secondary"
            onPress={createInvite}
            disabled={inviteBusy}
            testID="family-invite"
          />
        ) : null}
        {invite !== null ? (
          <View style={styles.invite}>
            <Text variant="caption" color="textMuted">
              {t('family.invite.codeLabel')}
            </Text>
            <Text variant="title" accessibilityLabel={invite.split('').join(' ')} selectable testID="invite-code">
              {invite}
            </Text>
            <Text variant="caption" color="textMuted">
              {t('family.invite.validity')}
            </Text>
            <Button label={t('family.invite.share')} onPress={() => shareInvite(invite)} />
          </View>
        ) : null}
        {errorKey ? <Banner tone="error" message={t(errorKey)} /> : null}
      </Card>

      <Card>
        <Text variant="heading">{t('children.title')}</Text>
        {children.length === 0 ? <Text color="textMuted">{t('children.empty')}</Text> : null}
        {children.map((child) => (
          <Pressable
            key={child.id}
            accessibilityRole="button"
            accessibilityLabel={t('children.editLabel', { name: child.name })}
            onPress={() => router.push({ pathname: '/children/[id]', params: { id: child.id } })}
            style={styles.childRow}
            testID={`child-${child.id}`}
          >
            <Text variant="label">{child.name}</Text>
            <Text variant="caption" color="textMuted">
              {childDates(child, t)}
            </Text>
          </Pressable>
        ))}
        <Button label={t('children.add')} variant="secondary" onPress={() => router.push('/children/add')} />
      </Card>

      <ReminderTimingCard />

      <Card>
        <Button
          label={t('modules.settings.title')}
          variant="ghost"
          onPress={() => router.push('/settings/modules')}
          testID="open-modules-settings"
        />
        <Button label={t('account.title')} variant="ghost" onPress={() => router.push('/settings/account')} />
        <Button label={t('family.signOut')} variant="ghost" onPress={confirmSignOut} />
        {__DEV__ ? (
          <Button label={t('debug.open')} variant="ghost" onPress={() => router.push('/debug')} />
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: minTouchTarget },
  dot: { width: sizes.statusDot, height: sizes.statusDot, borderRadius: radii.pill },
  invite: { gap: spacing.xs, alignItems: 'flex-start' },
  childRow: { minHeight: minTouchTarget, justifyContent: 'center', paddingVertical: spacing.xs },
});
