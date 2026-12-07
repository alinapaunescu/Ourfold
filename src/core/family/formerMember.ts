// "A former member" (D12): what a log, tick or note shows for someone who has left the family or deleted their
// account. Their rows stay (ADR: soft membership), but their profile is no longer readable, so there is no name to
// show and nothing is guessed. One helper, used by every module through useMemberName().
import { useCallback } from 'react';

import { useTranslation } from '@/core/i18n';

import { useMembers } from './repo';

export interface NamedMember {
  user_id: string;
  display_name: string | null;
}

export interface MemberNameLabels {
  /** "a former member" */
  former: string;
  /** For a member who never set a name. */
  unnamed: string;
}

/** The name to show for `userId`: the member's name, or "a former member" when they are no longer in the family. */
export function memberDisplayName(
  members: readonly NamedMember[],
  userId: string,
  labels: MemberNameLabels,
): string {
  const member = members.find((candidate) => candidate.user_id === userId);
  if (!member) return labels.former;
  const name = member.display_name?.trim() ?? '';
  return name.length > 0 ? name : labels.unnamed;
}

/** True when `userId` is not (or no longer) one of the family's members. */
export function isFormerMember(members: readonly NamedMember[], userId: string): boolean {
  return !members.some((candidate) => candidate.user_id === userId);
}

/** `nameOf(userId)` for the family: "Alex", or "a former member". */
export function useMemberName(familyId: string): (userId: string) => string {
  const { t } = useTranslation();
  const { rows } = useMembers(familyId);
  return useCallback(
    (userId: string) =>
      memberDisplayName(rows, userId, { former: t('family.formerMember'), unnamed: t('family.unnamed') }),
    [rows, t],
  );
}
