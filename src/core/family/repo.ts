// All SQL for families, members, profiles, children and consents on the device (R13). Reads are watched
// queries parsed with zod (R14); writes go to the local database and upload in the background (§7).
import { useMemo } from 'react';
import { z } from 'zod';

import { getSupabase } from '@/core/auth';
import { useParsedQuery, usePowerSync } from '@/core/db';
import { systemClock, type CalendarDate, type TimeZoneId } from '@/core/time';
import { newId } from '@/core/sync';
import { displayMemberColor } from '@/ui/theme/memberColor';

import { createFamilyApi, type FamilyApi } from './api';

const role = z.enum(['owner', 'adult', 'caregiver']);
export type MemberRole = z.infer<typeof role>;

const familyRow = z.object({
  id: z.string(),
  name: z.string(),
  home_timezone: z.string(),
  role,
});
export type ActiveFamily = z.infer<typeof familyRow>;

const memberRow = z.object({
  id: z.string(),
  user_id: z.string(),
  role,
  display_name: z.string().nullable(),
  // A retired colour (clay) still on this phone is shown as its replacement (migration 0017).
  color: z.string().nullable().transform(displayMemberColor),
  /** When they joined (an instant), for "Joined 3 Oct 2026" in Settings › Family (D12). */
  joined_at: z.string().nullish(),
});
export type Member = z.infer<typeof memberRow>;

const profileRow = z.object({
  id: z.string(),
  display_name: z.string().nullable(),
  color: z.string().nullable().transform(displayMemberColor),
});
export type Profile = z.infer<typeof profileRow>;

const calendarDateText = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const childRow = z.object({
  id: z.string(),
  name: z.string(),
  birth_date: calendarDateText.nullable(),
  due_date: calendarDateText.nullable(),
  /** Optional, only for growth-chart references (D12). */
  sex: z.enum(['female', 'male']).nullish().catch(null),
});
export type Child = z.infer<typeof childRow>;
export type ChildSex = 'female' | 'male';

/** The family the user belongs to (the earliest joined, if several). Null while they have none. */
export function useActiveFamily(userId: string): { family: ActiveFamily | null; isLoading: boolean } {
  const { rows, isLoading } = useParsedQuery(
    familyRow,
    'families',
    `SELECT f.id, f.name, f.home_timezone, m.role
       FROM family_members m JOIN families f ON f.id = m.family_id
      WHERE m.user_id = ? AND m.deleted_at IS NULL AND f.deleted_at IS NULL
      ORDER BY m.joined_at, f.id LIMIT 1`,
    [userId],
  );
  return { family: rows[0] ?? null, isLoading };
}

export const HEALTH_DATA_CONSENT = 'health_data';

/** Whether the user has an active (not revoked) consent of this kind. */
export function useHasConsent(userId: string, kind: string): { granted: boolean; isLoading: boolean } {
  const { rows, isLoading } = useParsedQuery(
    z.object({ id: z.string() }),
    'consents',
    `SELECT id FROM consents
      WHERE user_id = ? AND kind = ? AND revoked_at IS NULL AND deleted_at IS NULL LIMIT 1`,
    [userId, kind],
  );
  return { granted: rows.length > 0, isLoading };
}

export function useMembers(familyId: string) {
  return useParsedQuery(
    memberRow,
    'family_members',
    `SELECT m.id, m.user_id, m.role, p.display_name, COALESCE(m.color, p.color) AS color, m.joined_at
       FROM family_members m LEFT JOIN profiles p ON p.id = m.user_id
      WHERE m.family_id = ? AND m.deleted_at IS NULL
      ORDER BY m.joined_at, m.id`,
    [familyId],
  );
}

export function useMyProfile(userId: string): Profile | null {
  const { rows } = useParsedQuery(
    profileRow,
    'profiles',
    'SELECT id, display_name, color FROM profiles WHERE id = ?',
    [userId],
  );
  return rows[0] ?? null;
}

export function useChildren(familyId: string) {
  return useParsedQuery(
    childRow,
    'children',
    `SELECT id, name, birth_date, due_date, sex FROM children
      WHERE family_id = ? AND deleted_at IS NULL ORDER BY created_at, id`,
    [familyId],
  );
}

export function useChild(childId: string): { child: Child | null; isLoading: boolean } {
  const { rows, isLoading } = useParsedQuery(
    childRow,
    'children',
    'SELECT id, name, birth_date, due_date, sex FROM children WHERE id = ? AND deleted_at IS NULL',
    [childId],
  );
  return { child: rows[0] ?? null, isLoading };
}

export interface ChildInput {
  name: string;
  dueDate: CalendarDate | null;
  birthDate: CalendarDate | null;
}

type ChildColumns = { name: string; due_date: string | null; birth_date: string | null };

/** Only the columns that changed, so concurrent edits of other fields both survive (§7, field-level LWW). */
export function changedColumns(before: ChildColumns, after: ChildColumns): Partial<ChildColumns> {
  const changes: Partial<ChildColumns> = {};
  if (before.name !== after.name) changes.name = after.name;
  if (before.due_date !== after.due_date) changes.due_date = after.due_date;
  if (before.birth_date !== after.birth_date) changes.birth_date = after.birth_date;
  return changes;
}

export function useFamilyWrites(userId: string) {
  const db = usePowerSync();
  return useMemo(
    () => ({
      async addChild(familyId: string, input: ChildInput, birthTz: TimeZoneId): Promise<string> {
        const id = newId();
        await db.execute(
          `INSERT INTO children (id, family_id, name, due_date, birth_date, birth_tz, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            familyId,
            input.name.trim(),
            input.dueDate,
            input.birthDate,
            input.birthDate ? birthTz : null,
            userId,
            systemClock.now(),
          ],
        );
        return id;
      },

      async updateChild(before: Child, input: ChildInput): Promise<void> {
        const changes = changedColumns(before, {
          name: input.name.trim(),
          due_date: input.dueDate,
          birth_date: input.birthDate,
        });
        const columns = Object.keys(changes) as (keyof ChildColumns)[];
        if (columns.length === 0) return;
        await db.execute(
          `UPDATE children SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
          [...columns.map((c) => changes[c] ?? null), before.id],
        );
      },

      async updateProfile(displayName: string, color: string): Promise<void> {
        await db.execute('UPDATE profiles SET display_name = ?, color = ? WHERE id = ?', [
          displayName.trim(),
          color,
          userId,
        ]);
      },

      /** Settings › You (D12): your name, everywhere in the family. */
      async updateMyName(displayName: string): Promise<void> {
        await db.execute('UPDATE profiles SET display_name = ? WHERE id = ?', [displayName.trim(), userId]);
      },

      /**
       * Settings › You (D12): your colour. The family shows the member row's colour over the profile's, so both
       * change (RLS lets a member change only their own row's colour).
       */
      async updateMyColor(memberId: string | null, color: string): Promise<void> {
        await db.writeTransaction(async (tx) => {
          await tx.execute('UPDATE profiles SET color = ? WHERE id = ?', [color, userId]);
          if (memberId !== null) await tx.execute('UPDATE family_members SET color = ? WHERE id = ?', [color, memberId]);
        });
      },

      /** Settings › Family (D12): owner or adult only (RLS). */
      async renameFamily(familyId: string, name: string): Promise<void> {
        await db.execute('UPDATE families SET name = ? WHERE id = ?', [name.trim(), familyId]);
      },

      /** Settings › Family › a child (D12): null clears it. */
      async setChildSex(childId: string, sex: ChildSex | null): Promise<void> {
        await db.execute('UPDATE children SET sex = ? WHERE id = ?', [sex, childId]);
      },

      async grantConsent(kind: string, policyVersion: string): Promise<void> {
        await db.execute(
          `INSERT INTO consents (id, user_id, kind, policy_version, granted_at, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [newId(), userId, kind, policyVersion, systemClock.now(), userId, systemClock.now()],
        );
      },
    }),
    [db, userId],
  );
}

let api: FamilyApi | undefined;

/** The online-only membership RPCs (create, invite, join, leave, remove). */
export function getFamilyApi(): FamilyApi {
  api ??= createFamilyApi((fn, args) => getSupabase().rpc(fn, args));
  return api;
}
