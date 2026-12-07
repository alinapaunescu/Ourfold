// "Join Sam's family?" (D15): who is in the family and what is shared, before anything happens (preview_invite).
// Join runs accept_invite (online only); About you follows once the family has synced to this phone.
// "Not my family" goes back to the code.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useStatus } from '@/core/db';
import { useTranslation } from '@/core/i18n';
import { useTodayOn } from '@/core/modules';
import {
  deviceTimeZone,
  formatCalendarDate,
  formatChildAge,
  parseCalendarDate,
  systemClock,
  type CalendarDate,
} from '@/core/time';
import { Avatar, Banner, Button, Card, LoadingView, Text, spacing } from '@/ui';

import { FamilyApiError, type InvitePreview } from '../api';
import { OnboardingFrame } from '../components/OnboardingFrame';
import { useGoWhen } from '../components/useGoWhen';
import { joinErrorKey } from '../errors';
import { useOnboardingFacts } from '../gate';
import { useInviteStore } from '../inviteStore';
import { useOnboardingStore } from '../onboardingStore';
import { getFamilyApi } from '../repo';

type Translate = ReturnType<typeof useTranslation>['t'];

/** "Sam · owner · Robin, 7 weeks", or "Sam · owner · baby due 20 Mar 2027". */
export function previewLine(preview: InvitePreview, today: CalendarDate, t: Translate): string {
  const owner = preview.members.find((member) => member.role === 'owner') ?? preview.members[0];
  const parts: string[] = [];
  if (owner) parts.push(t('onboarding.confirm.owner', { name: owner.display_name || t('onboarding.confirm.someone') }));
  const dated = preview.children.map((child) => ({
    name: child.name,
    birthDate: child.birth_date === null ? null : parseCalendarDate(child.birth_date),
    dueDate: child.due_date === null ? null : parseCalendarDate(child.due_date),
  }));
  const born = dated.filter((child) => child.birthDate !== null);
  const first = born[0];
  if (first) {
    const age = formatChildAge(first, today, t);
    const names = born.map((child) => child.name).join(t('onboarding.confirm.and'));
    parts.push(age ? `${names}, ${age}` : names);
  } else {
    const due = dated.find((child) => child.dueDate !== null)?.dueDate;
    if (due) parts.push(t('onboarding.confirm.babyDue', { date: formatCalendarDate(due) }));
  }
  return parts.join(' · ');
}

export default function JoinConfirmScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const online = useStatus().connected;
  const today = useTodayOn(systemClock, deviceTimeZone());
  const preview = useOnboardingStore((state) => state.preview);
  const setJoined = useOnboardingStore((state) => state.setJoined);
  const joined = useOnboardingStore((state) => state.joined);
  const setLinkCode = useInviteStore((state) => state.setPendingCode);
  const { hasFamily } = useOnboardingFacts();
  const goAboutYou = useGoWhen(hasFamily, '/about-you', 'replace');
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  if (preview === null) return null;
  if (joined) return <LoadingView label={t('common.loading')} message={t('onboarding.join.joining')} />;

  const { family, members, children } = preview.preview;
  const owner = members.find((member) => member.role === 'owner') ?? members[0];
  const ownerName = owner?.display_name || t('onboarding.confirm.someone');
  const firstChild = children[0]?.name;

  const join = async () => {
    setBusy(true);
    setErrorKey(null);
    try {
      await getFamilyApi().acceptInvite(preview.code);
      setLinkCode(null);
      setJoined(true);
      goAboutYou();
    } catch (error) {
      setErrorKey(joinErrorKey(error instanceof FamilyApiError ? error.code : 'unexpected'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <OnboardingFrame
      step="join-confirm"
      title={t('onboarding.confirm.title', { family: family.name })}
      subtitle={t('onboarding.confirm.subtitle')}
      footer={
        <>
          <Button
            label={online ? t('onboarding.confirm.join') : t('settings.needsConnection')}
            onPress={join}
            disabled={busy || !online}
            testID="join-confirm"
          />
          <Button
            label={t('onboarding.confirm.notMine')}
            variant="secondary"
            onPress={() => router.back()}
            testID="join-not-mine"
          />
        </>
      }
      testID="join-confirm-screen"
    >
      <Card>
        <View style={styles.avatars}>
          {members.map((member, index) => (
            <Avatar
              key={`m${index}`}
              name={member.display_name || '?'}
              color={member.color}
            />
          ))}
          {children.map((child, index) => (
            <Avatar key={`c${index}`} name={child.name} color={null} />
          ))}
        </View>
        <Text variant="heading">{family.name}</Text>
        <Text color="textMuted" testID="join-confirm-line">
          {previewLine(preview.preview, today, t)}
        </Text>
      </Card>
      <Card>
        <View style={styles.point}>
          <Text>{'•'}</Text>
          <Text style={styles.pointText}>
            {firstChild
              ? t('onboarding.confirm.sharedWithChild', { child: firstChild })
              : t('onboarding.confirm.shared')}
          </Text>
        </View>
        <View style={styles.point}>
          <Text>{'•'}</Text>
          <Text style={styles.pointText}>{t('onboarding.confirm.private', { name: ownerName })}</Text>
        </View>
      </Card>
      {errorKey ? <Banner tone="error" message={t(errorKey)} /> : null}
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  avatars: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  point: { flexDirection: 'row', gap: spacing.sm },
  pointText: { flex: 1 },
});
