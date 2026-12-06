// Family members for the attendee picker, filters and colours (from core/family). Same as Household's (R11).
// The Calendar screen reads them once and shares them (D6): every row, avatar and dot asking on its own made one
// query each, and on a phone they arrived at different times (a row's name and its avatar disagreed for a moment).
import { createContext, createElement, useContext, useMemo, type ReactNode } from 'react';

import { useMembers } from '@/core/family/repo';
import { useModuleContext } from '@/core/modules';

export interface MemberInfo {
  userId: string;
  name: string;
  color: string | null;
}

export interface MemberDirectory {
  members: MemberInfo[];
  byId: ReadonlyMap<string, MemberInfo>;
}

/** Reads the family's members (one query). */
export function useMemberDirectory(): MemberDirectory {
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

const NO_MEMBERS: MemberDirectory = { members: [], byId: new Map() };
const SharedMembers = createContext<MemberDirectory | null>(null);

/** Reads the members once for everything under it. */
export function MemberDirectoryProvider({ children }: { children: ReactNode }) {
  const directory = useMemberDirectory();
  return createElement(SharedMembers.Provider, { value: directory }, children);
}

/** The members shared by MemberDirectoryProvider (none outside one). */
export function useSharedMembers(): MemberDirectory {
  return useContext(SharedMembers) ?? NO_MEMBERS;
}
