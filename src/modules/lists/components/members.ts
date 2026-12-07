// Family members for "who added it" and "Shared with Alex" (from core/family; the Lists module has its own copy of
// this small hook because modules never import each other, R11).
import { useMemo } from 'react';

import { useMembers } from '@/core/family/repo';
import { useModuleContext } from '@/core/modules';

export interface ListMember {
  userId: string;
  name: string;
  color: string | null;
}

export function useListMembers(): {
  byId: ReadonlyMap<string, ListMember>;
  /** The other adults of the family (not caregivers), for "Shared with Alex". */
  others: ListMember[];
} {
  const { familyId, userId } = useModuleContext();
  const { rows } = useMembers(familyId);
  return useMemo(() => {
    const members = rows.map((row) => ({
      userId: row.user_id,
      name: row.display_name ?? '',
      color: row.color,
      role: row.role,
    }));
    return {
      byId: new Map(members.map((member) => [member.userId, member])),
      others: members.filter((member) => member.userId !== userId && member.role !== 'caregiver'),
    };
  }, [rows, userId]);
}
