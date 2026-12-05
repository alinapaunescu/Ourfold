// Family members for assignee pickers and colours (from core/family).
import { useMemo } from 'react';

import { useMembers } from '@/core/family/repo';
import { useModuleContext } from '@/core/modules';

export interface MemberInfo {
  userId: string;
  name: string;
  color: string | null;
}

export function useMemberDirectory(): { members: MemberInfo[]; byId: ReadonlyMap<string, MemberInfo> } {
  const { familyId } = useModuleContext();
  const { rows } = useMembers(familyId);
  return useMemo(() => {
    const members = rows.map((row) => ({
      userId: row.user_id,
      name: row.display_name ?? '',
      color: row.color,
    }));
    return { members, byId: new Map(members.map((member) => [member.userId, member])) };
  }, [rows]);
}
