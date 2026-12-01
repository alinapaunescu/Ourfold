// Growth entries (Phase 7 task 9): parents type kilograms and centimetres; the database stores grams and
// millimetres. No percentiles yet (WHO reference tables are a later content task, R4).
import { compareDates, diffDays, type CalendarDate } from '@/core/time';

export interface Measurement {
  id: string;
  childId: string;
  measuredOn: CalendarDate;
  weightG: number | null;
  lengthMm: number | null;
  headMm: number | null;
}

/** The server's ranges (migration 0016): they only catch a misplaced decimal point. */
export const GROWTH_LIMITS = {
  weightG: { min: 300, max: 40_000 },
  lengthMm: { min: 200, max: 1500 },
  headMm: { min: 150, max: 700 },
} as const;

export type GrowthField = keyof typeof GROWTH_LIMITS;

/** "4,87" or "4.87" → 4.87; empty → null; anything else → NaN. Both decimal marks are accepted. */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim().replace(',', '.');
  if (trimmed === '') return null;
  return /^\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

export type ParsedGrowth =
  | { ok: true; weightG: number | null; lengthMm: number | null; headMm: number | null }
  | { ok: false; errors: Partial<Record<GrowthField | 'empty', true>> };

/** Form text (kg, cm, cm) → stored units, with the same checks as the server. */
export function parseGrowthInput(input: {
  weightKg: string;
  lengthCm: string;
  headCm: string;
}): ParsedGrowth {
  const values = {
    weightG: scale(parseDecimal(input.weightKg), 1000),
    lengthMm: scale(parseDecimal(input.lengthCm), 10),
    headMm: scale(parseDecimal(input.headCm), 10),
  };
  const errors: Partial<Record<GrowthField | 'empty', true>> = {};
  for (const field of Object.keys(values) as GrowthField[]) {
    const value = values[field];
    if (value === null) continue;
    const limits = GROWTH_LIMITS[field];
    if (Number.isNaN(value) || value < limits.min || value > limits.max) errors[field] = true;
  }
  if (values.weightG === null && values.lengthMm === null && values.headMm === null)
    errors.empty = true;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, ...values };
}

function scale(value: number | null, factor: number): number | null {
  if (value === null || Number.isNaN(value)) return value;
  return Math.round(value * factor);
}

/** Stored units → form text. */
export function formatKg(grams: number | null): string {
  return grams === null ? '' : String(Number((grams / 1000).toFixed(3)));
}

export function formatCm(mm: number | null): string {
  return mm === null ? '' : String(Number((mm / 10).toFixed(1)));
}

/** Newest first, for the list. */
export function sortNewestFirst(rows: readonly Measurement[]): Measurement[] {
  return [...rows].sort(
    (a, b) => compareDates(b.measuredOn, a.measuredOn) || (a.id < b.id ? 1 : -1),
  );
}

export interface GrowthPoint {
  /** Days since the first measurement shown (the chart's x). */
  day: number;
  date: CalendarDate;
  value: number;
}

/** Points of one field over time, oldest first, skipping entries without that field. */
export function growthSeries(rows: readonly Measurement[], field: GrowthField): GrowthPoint[] {
  const withValue = [...rows]
    .filter((row) => row[field] !== null)
    .sort((a, b) => compareDates(a.measuredOn, b.measuredOn));
  const first = withValue[0];
  if (!first) return [];
  return withValue.map((row) => ({
    day: diffDays(first.measuredOn, row.measuredOn),
    date: row.measuredOn,
    value: row[field] ?? 0,
  }));
}
