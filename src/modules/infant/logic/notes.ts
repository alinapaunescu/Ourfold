// Notes about a baby (D10, ourfold-baby.html "Notes"): kinds, the search pieces the repo's SQL uses, the Notes
// screen's groups (pinned first, then by month), the weight steppers and the save check. Pure, so it is tested
// without a database. Weights are stored in grams and lengths in millimetres, like Growth (R4: no reference
// values, only the server's typing-mistake ranges).
import {
  calendarDateFromParts,
  compareDates,
  datePartsOf,
  localDateOf,
  type CalendarDate,
  type Instant,
  type TimeZoneId,
} from '@/core/time';

import { GROWTH_LIMITS, type Measurement } from './growth';

export const NOTE_KINDS = ['weight', 'health', 'feeding', 'sleep', 'other'] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

export function isNoteKind(value: string): value is NoteKind {
  return (NOTE_KINDS as readonly string[]).includes(value);
}

/** The server's limit (migration 0020). */
export const NOTE_TEXT_MAX = 2000;

/** The Notes screen's chips: everything, the pinned notes, or one kind. */
export type NoteFilter = 'all' | 'pinned' | NoteKind;
export const NOTE_FILTERS: readonly NoteFilter[] = ['all', 'pinned', ...NOTE_KINDS];

export interface ChildNote {
  id: string;
  childId: string;
  kind: NoteKind;
  text: string;
  pinned: boolean;
  measurementId: string | null;
  createdAt: Instant;
  createdBy: string | null;
  editedBy: string | null;
  /** The linked measurement's values (a weight note), or null when there is none or it was deleted. */
  weightG: number | null;
  lengthMm: number | null;
  measuredOn: CalendarDate | null;
}

// --- search ---------------------------------------------------------------------------------------------------

/** A LIKE pattern for "contains", with %, _ and the escape character itself escaped (use ESCAPE '\'). */
export function likeContains(query: string): string {
  return `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/**
 * The kinds a search matches by name ("weight" finds the "Weight and size" notes), in the reader's language. The
 * SQL then matches `kind IN (…)` alongside the words.
 */
export function kindsMatching(query: string, labelOf: (kind: NoteKind) => string): NoteKind[] {
  const q = query.trim().toLocaleLowerCase();
  if (q === '') return [];
  return NOTE_KINDS.filter((kind) => labelOf(kind).toLocaleLowerCase().includes(q));
}

/** A search for a weight is written the way the list shows it: "4,9" finds "4.9 kg". */
export function weightSearchText(query: string): string {
  return query.trim().replace(/(\d),(\d)/g, '$1.$2');
}

// --- the list -------------------------------------------------------------------------------------------------

export type NoteGroup =
  { key: 'pinned'; notes: ChildNote[] } | { key: string; month: CalendarDate; notes: ChildNote[] };

/**
 * The Notes screen's groups, newest first: with `pinnedFirst` (all notes, no search) the pinned ones lead under
 * "Pinned", then every other note under the month it was written in, in the viewer's zone.
 */
export function groupNotes(
  notes: readonly ChildNote[],
  timeZone: TimeZoneId,
  pinnedFirst: boolean,
): NoteGroup[] {
  const groups: NoteGroup[] = [];
  const pinned = pinnedFirst ? notes.filter((note) => note.pinned) : [];
  if (pinned.length > 0) groups.push({ key: 'pinned', notes: pinned });
  const byMonth = new Map<string, { month: CalendarDate; notes: ChildNote[] }>();
  for (const note of notes) {
    if (pinnedFirst && note.pinned) continue;
    const { year, month } = datePartsOf(localDateOf(note.createdAt, timeZone));
    const first = calendarDateFromParts(year, month, 1);
    const group = byMonth.get(first) ?? { month: first, notes: [] };
    group.notes.push(note);
    byMonth.set(first, group);
  }
  for (const [key, group] of byMonth) groups.push({ key, ...group });
  return groups;
}

/** The Baby tab shows the newest two pinned notes. */
export const PINNED_ON_BABY_TAB = 2;

export function pinnedForBabyTab(notes: readonly ChildNote[]): ChildNote[] {
  return notes.filter((note) => note.pinned).slice(0, PINNED_ON_BABY_TAB);
}

/**
 * How the weight changed since the measurement before this note's ("+0.5 kg since Nov 13"): plain arithmetic on
 * the parents' own numbers, never a judgement. Null without an earlier weight.
 */
export function weightChange(
  note: ChildNote,
  measurements: readonly Measurement[],
): { deltaG: number; since: CalendarDate } | null {
  if (note.weightG === null || note.measuredOn === null) return null;
  const measuredOn = note.measuredOn;
  const earlier = measurements
    .filter(
      (m) =>
        m.id !== note.measurementId &&
        m.weightG !== null &&
        compareDates(m.measuredOn, measuredOn) < 0,
    )
    .sort((a, b) => compareDates(b.measuredOn, a.measuredOn))[0];
  if (!earlier || earlier.weightG === null) return null;
  return { deltaG: note.weightG - earlier.weightG, since: earlier.measuredOn };
}

// --- the editor -----------------------------------------------------------------------------------------------

/** The weight stepper moves 0.1 kg, the length stepper 1 cm. */
export const WEIGHT_STEP_G = 100;
export const LENGTH_STEP_MM = 10;

function clamp(value: number, limits: { min: number; max: number }): number {
  return Math.min(limits.max, Math.max(limits.min, value));
}

/** One step of the weight stepper, within the server's range. */
export function stepWeight(grams: number, direction: 1 | -1): number {
  return clamp(grams + direction * WEIGHT_STEP_G, GROWTH_LIMITS.weightG);
}

/** One step of the length stepper, within the server's range. */
export function stepLength(mm: number, direction: 1 | -1): number {
  return clamp(mm + direction * LENGTH_STEP_MM, GROWTH_LIMITS.lengthMm);
}

/**
 * Where the weight note's steppers start: the child's last weight and last length (each from the newest
 * measurement that has it). Null when there is none: Ourfold never suggests a weight (G11), the parent types it.
 */
export function stepperStart(measurements: readonly Measurement[]): {
  weightG: number | null;
  lengthMm: number | null;
} {
  const newestFirst = [...measurements].sort((a, b) => compareDates(b.measuredOn, a.measuredOn));
  return {
    weightG: newestFirst.find((m) => m.weightG !== null)?.weightG ?? null,
    lengthMm: newestFirst.find((m) => m.lengthMm !== null)?.lengthMm ?? null,
  };
}

export type NoteError = 'empty' | 'noMeasurement' | 'tooLong';

/**
 * Why a note can't be saved, or null. A note needs words, except a weight note, which needs a weight or a length
 * (the numbers are the note).
 */
export function noteError(input: {
  kind: NoteKind;
  text: string;
  weightG: number | null;
  lengthMm: number | null;
}): NoteError | null {
  if (input.text.length > NOTE_TEXT_MAX) return 'tooLong';
  if (input.kind === 'weight') {
    return input.weightG === null && input.lengthMm === null ? 'noMeasurement' : null;
  }
  return input.text.trim() === '' ? 'empty' : null;
}
