// What the Settings screens read about the family (D12): you, the other adults, whether your partner has joined,
// the children, and whether this phone has a connection (invite, leave and delete need one).
import { useUserId } from '@/core/auth';
import { useStatus } from '@/core/db';
import { useActiveFamily, useChildren, useMembers, type Member } from '@/core/family/repo';

export function useSettingsFamily() {
  const userId = useUserId();
  const { family, isLoading } = useActiveFamily(userId);
  const { rows: members } = useMembers(family?.id ?? '');
  const { rows: children } = useChildren(family?.id ?? '');
  const me: Member | null = members.find((member) => member.user_id === userId) ?? null;
  const adults = members.filter((member) => member.role !== 'caregiver');
  const others = adults.filter((member) => member.user_id !== userId);
  return {
    userId,
    family,
    isLoading,
    members,
    me,
    adults,
    /** The other adults (your partner). */
    others,
    /** "Waiting for your partner" until another adult has joined. */
    partnerJoined: others.length > 0,
    children,
  };
}

/** True while PowerSync is connected: online-only actions (invite, leave) say "Needs a connection" otherwise. */
export function useIsOnline(): boolean {
  return useStatus().connected;
}
