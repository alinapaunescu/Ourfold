// Typed wrappers for the online-only family RPCs in supabase/migrations/0003, 0007 and 0023.
// The Supabase client arrives in Phase 3, so this file takes a minimal `rpc` function instead of importing it:
//   createFamilyApi((fn, args) => supabase.rpc(fn, args))
// Every result is parsed with zod (R14). Failures become a FamilyApiError with a stable code for the UI.
import { z } from 'zod';

/** What `supabase.rpc()` resolves to, reduced to the parts we use. */
export type RpcResult = {
  data: unknown;
  error: { message: string; code?: string } | null;
};

export type FamilyRpcName =
  | 'create_family'
  | 'create_invite'
  | 'preview_invite'
  | 'accept_invite'
  | 'leave_family'
  | 'remove_member';

export type RpcCaller = (
  fn: FamilyRpcName,
  args: Record<string, unknown>,
) => PromiseLike<RpcResult>;

/** Error keys raised or returned by the SQL functions. Keep in sync with the migrations. */
export const familyErrorCodes = [
  'not_authenticated',
  'not_allowed',
  'not_a_member',
  'last_owner',
  'invalid_name',
  'invalid_timezone',
  'invalid_code',
  'invite_expired',
  'invite_used',
  'already_member',
  'too_many_attempts',
] as const;

export type FamilyErrorCode = (typeof familyErrorCodes)[number] | 'unexpected';

export class FamilyApiError extends Error {
  readonly code: FamilyErrorCode;

  constructor(code: FamilyErrorCode, options?: { cause?: unknown }) {
    super(`family_api:${code}`, options);
    this.name = 'FamilyApiError';
    this.code = code;
  }
}

/** Same alphabet as the server: no 0, O, 1 or I. */
export const INVITE_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;

/** Upper-cases and strips spaces, exactly like accept_invite() does on the server. */
export function normalizeInviteCode(input: string): string {
  return input.replace(/\s/g, '').toUpperCase();
}

export function isWellFormedInviteCode(input: string): boolean {
  return INVITE_CODE_PATTERN.test(normalizeInviteCode(input));
}

const familyIdSchema = z.uuid();
const inviteCodeSchema = z.string().regex(INVITE_CODE_PATTERN);
const inviteFailure = z.object({
  ok: z.literal(false),
  error: z.enum(['invalid_code', 'invite_expired', 'invite_used', 'already_member', 'too_many_attempts']),
});
const calendarDateText = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const invitePreviewSchema = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true),
    family: z.object({ name: z.string() }),
    members: z.array(
      z.object({
        display_name: z.string().nullable(),
        color: z.string().nullable(),
        role: z.enum(['owner', 'adult', 'caregiver']),
      }),
    ),
    children: z.array(
      z.object({
        name: z.string(),
        birth_date: calendarDateText.nullable(),
        due_date: calendarDateText.nullable(),
      }),
    ),
  }),
  inviteFailure,
]);

/** What preview_invite() shows before joining (D15, "Join Sam's family?"). */
export type InvitePreview = Omit<Extract<z.infer<typeof invitePreviewSchema>, { ok: true }>, 'ok'>;

const acceptInviteSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), family_id: z.uuid() }),
  z.object({
    ok: z.literal(false),
    error: z.enum([
      'invalid_code',
      'invite_expired',
      'invite_used',
      'already_member',
      'too_many_attempts',
    ]),
  }),
]);

function toErrorCode(message: string): FamilyErrorCode {
  const known: readonly string[] = familyErrorCodes;
  return known.includes(message) ? (message as FamilyErrorCode) : 'unexpected';
}

async function call(
  rpc: RpcCaller,
  fn: FamilyRpcName,
  args: Record<string, unknown>,
): Promise<unknown> {
  let result: RpcResult;
  try {
    result = await rpc(fn, args);
  } catch (cause) {
    throw new FamilyApiError('unexpected', { cause });
  }
  if (result.error) {
    throw new FamilyApiError(toErrorCode(result.error.message), { cause: result.error });
  }
  return result.data;
}

function parse<T>(schema: z.ZodType<T>, data: unknown): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new FamilyApiError('unexpected', { cause: parsed.error });
  }
  return parsed.data;
}

export type FamilyApi = ReturnType<typeof createFamilyApi>;

export function createFamilyApi(rpc: RpcCaller) {
  return {
    /** Creates a family with the caller as owner. Returns the new family id. */
    async createFamily(name: string, homeTimezone: string): Promise<string> {
      const data = await call(rpc, 'create_family', {
        p_name: name,
        p_home_timezone: homeTimezone,
      });
      return parse(familyIdSchema, data);
    },

    /** Owner or adult only. Returns a 6-character code valid for 72 hours. */
    async createInvite(familyId: string): Promise<string> {
      const data = await call(rpc, 'create_invite', { p_family_id: familyId });
      return parse(inviteCodeSchema, data);
    },

    /** Who is in the family behind a code, without joining or using the code up (D15). */
    async previewInvite(code: string): Promise<InvitePreview> {
      const data = await call(rpc, 'preview_invite', { p_code: normalizeInviteCode(code) });
      const result = parse(invitePreviewSchema, data);
      if (!result.ok) {
        throw new FamilyApiError(result.error);
      }
      return { family: result.family, members: result.members, children: result.children };
    },

    /** Joins the family as an adult. Returns the family id. */
    async acceptInvite(code: string): Promise<string> {
      const data = await call(rpc, 'accept_invite', { p_code: normalizeInviteCode(code) });
      const result = parse(acceptInviteSchema, data);
      if (!result.ok) {
        throw new FamilyApiError(result.error);
      }
      return result.family_id;
    },

    /** The last owner can't leave while others remain; the last member out closes the family. */
    async leaveFamily(familyId: string): Promise<void> {
      await call(rpc, 'leave_family', { p_family_id: familyId });
    },

    /** Owner only. Removing yourself is the same as leaving. */
    async removeMember(familyId: string, userId: string): Promise<void> {
      await call(rpc, 'remove_member', { p_family_id: familyId, p_user_id: userId });
    },
  };
}
