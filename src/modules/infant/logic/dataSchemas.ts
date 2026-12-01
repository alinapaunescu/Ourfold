// The `data` column of care_events, one zod schema per care type (R14). The server only checks that data is a
// JSON object; what each type holds is defined here. Rows whose data doesn't match are skipped by the repo.
// No medical content here (R4): a medication's minimum interval is whatever the parent enters.
import { z } from 'zod';

import { parseInstant, type Instant } from '@/core/time';

export const CARE_TYPES = [
  'breastfeed',
  'bottle',
  'solids',
  'pump',
  'sleep',
  'diaper',
  'medication',
  'temperature',
  'bath',
  'note',
] as const;
export type CareType = (typeof CARE_TYPES)[number];

/** Types logged with a running timer (ended_at null while running). Every other type is a moment. */
export const TIMER_TYPES = ['breastfeed', 'sleep', 'pump'] as const satisfies readonly CareType[];
export type TimerType = (typeof TIMER_TYPES)[number];

export function isTimerType(type: CareType): type is TimerType {
  return (TIMER_TYPES as readonly CareType[]).includes(type);
}

/** Feeds for "last feed" and feeds per day. Solids and pumping are logged but aren't counted as feeds. */
export const FEED_TYPES = ['breastfeed', 'bottle'] as const satisfies readonly CareType[];

export function isCareType(value: string): value is CareType {
  return (CARE_TYPES as readonly string[]).includes(value);
}

const note = z.string().trim().max(500).optional();
const instantText = z.string().transform((value, ctx): Instant => {
  const parsed = parseInstant(value);
  if (parsed === null) {
    ctx.addIssue({ code: 'custom', message: 'instant' });
    return z.NEVER;
  }
  return parsed;
});
const seconds = z.number().int().min(0).max(86_400);

export const SIDES = ['left', 'right'] as const;
export type Side = (typeof SIDES)[number];
export const FEED_SIDES = ['left', 'right', 'both'] as const;
export type FeedSide = (typeof FEED_SIDES)[number];

export const BOTTLE_CONTENTS = ['breastmilk', 'formula'] as const;
export const DIAPER_KINDS = ['wet', 'dirty', 'both'] as const;
export type DiaperKind = (typeof DIAPER_KINDS)[number];

export const dataSchemas = {
  breastfeed: z.object({
    side: z.enum(FEED_SIDES),
    leftSeconds: seconds.optional(),
    rightSeconds: seconds.optional(),
    /** Timer feeds: the side in use from each moment on (the first is the starting side, at started_at). */
    switches: z
      .array(z.object({ side: z.enum(SIDES), at: instantText }))
      .max(50)
      .optional(),
    note,
  }),
  bottle: z.object({
    ml: z.number().min(1).max(1000),
    content: z.enum(BOTTLE_CONTENTS),
    note,
  }),
  solids: z.object({ food: z.string().trim().max(100).optional(), note }),
  pump: z.object({
    ml: z.number().min(0).max(1000).optional(),
    side: z.enum(FEED_SIDES).optional(),
    note,
  }),
  sleep: z.object({ location: z.string().trim().max(60).optional(), note }),
  diaper: z.object({ kind: z.enum(DIAPER_KINDS), note }),
  medication: z.object({
    name: z.string().trim().min(1).max(60),
    dose: z.number().positive().max(10_000),
    unit: z.string().trim().min(1).max(20),
    /** Entered by the parent (from the label or their doctor). The app never suggests one. */
    minIntervalHours: z.number().positive().max(168).optional(),
    note,
  }),
  temperature: z.object({ celsius: z.number().min(30).max(45), note }),
  bath: z.object({ note }),
  note: z.object({ note: z.string().trim().min(1).max(500) }),
} satisfies Record<CareType, z.ZodType>;

export type CareData<T extends CareType = CareType> = z.output<(typeof dataSchemas)[T]>;
export type BreastfeedData = CareData<'breastfeed'>;
export type MedicationData = CareData<'medication'>;

/** A care type with its parsed data: a discriminated union, so `if (x.type === 'bottle') x.data.ml` type-checks. */
export type TypedCareData = { [T in CareType]: { type: T; data: CareData<T> } }[CareType];

/** Parses the stored JSON text (or an object) for a type; null when it doesn't fit. */
export function parseCareData(type: CareType, raw: unknown): TypedCareData | null {
  let value: unknown = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (value === null || value === undefined) value = {};
  const result = dataSchemas[type].safeParse(value);
  if (!result.success) return null;
  // Safe: the schema was picked by `type`, so the data belongs to it.
  return { type, data: result.data } as TypedCareData;
}

/** Validates data before it's written; throws on a programming error (the forms validate first). */
export function serializeCareData(value: TypedCareData): string {
  const result = dataSchemas[value.type].safeParse(value.data);
  if (!result.success) throw new Error(`invalid ${value.type} data`);
  return JSON.stringify(result.data);
}
