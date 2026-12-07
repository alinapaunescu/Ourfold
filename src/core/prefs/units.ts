// Units for display (D12): weights, lengths and bottle volumes are stored metric (grams, millimetres, millilitres)
// and shown in the person's units. Pure: nothing here changes a stored value, and nothing reads the clock.
//   kg, cm  →  "4.87 kg", "56 cm"       lb, in  →  "10 lb 12 oz", "22 in"
//   ml      →  "120 ml"                 fl oz   →  "4 fl oz"
import type { VolumeUnit, WeightUnit } from './prefs';

export const GRAMS_PER_POUND = 453.59237;
export const GRAMS_PER_OUNCE = GRAMS_PER_POUND / 16;
export const MM_PER_INCH = 25.4;
/** US fluid ounce, the one on bottle markings. */
export const ML_PER_FL_OZ = 29.5735295625;

export function gramsToPounds(grams: number): number {
  return grams / GRAMS_PER_POUND;
}

export function poundsToGrams(pounds: number): number {
  return pounds * GRAMS_PER_POUND;
}

export function mmToInches(mm: number): number {
  return mm / MM_PER_INCH;
}

export function inchesToMm(inches: number): number {
  return inches * MM_PER_INCH;
}

export function mlToFlOz(ml: number): number {
  return ml / ML_PER_FL_OZ;
}

export function flOzToMl(flOz: number): number {
  return flOz * ML_PER_FL_OZ;
}

/** Whole pounds and ounces, rounded to the nearest ounce (16 oz carries into a pound). */
export function poundsAndOunces(grams: number): { pounds: number; ounces: number } {
  const totalOunces = Math.round(Math.max(0, grams) / GRAMS_PER_OUNCE);
  return { pounds: Math.floor(totalOunces / 16), ounces: totalOunces % 16 };
}

/** Rounds to `places` decimals and drops trailing zeros: 4.870 → "4.87", 56.0 → "56". */
export function trimNumber(value: number, places: number): string {
  const factor = 10 ** places;
  const rounded = Math.round(value * factor) / factor;
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

export interface UnitText {
  /** "{{kg}} kg" */
  kg: (value: string) => string;
  /** "{{lb}} lb {{oz}} oz" */
  lbOz: (pounds: number, ounces: number) => string;
  /** "{{oz}} oz" (under a pound) */
  oz: (ounces: number) => string;
  cm: (value: string) => string;
  inch: (value: string) => string;
  ml: (value: string) => string;
  flOz: (value: string) => string;
}

/** "4.87 kg" or "10 lb 12 oz". */
export function formatWeight(grams: number, unit: WeightUnit, text: UnitText): string {
  if (unit === 'kg') return text.kg(trimNumber(grams / 1000, 2));
  const { pounds, ounces } = poundsAndOunces(grams);
  return pounds === 0 ? text.oz(ounces) : text.lbOz(pounds, ounces);
}

/** A change in weight, signed: "+0.3 kg" or "+11 oz" / "−1 lb 2 oz". */
export function formatWeightChange(grams: number, unit: WeightUnit, text: UnitText): string {
  const sign = grams > 0 ? '+' : grams < 0 ? '−' : '';
  return sign + formatWeight(Math.abs(grams), unit, text);
}

/** "56 cm" or "22 in", to one decimal when there is one. Lengths follow the weight choice (kg, cm / lb, in). */
export function formatLength(mm: number, unit: WeightUnit, text: UnitText): string {
  return unit === 'kg' ? text.cm(trimNumber(mm / 10, 1)) : text.inch(trimNumber(mmToInches(mm), 1));
}

/** "120 ml" or "4 fl oz" (to the nearest half ounce, as bottles are marked). */
export function formatVolume(ml: number, unit: VolumeUnit, text: UnitText): string {
  if (unit === 'ml') return text.ml(trimNumber(ml, 0));
  return text.flOz(trimNumber(Math.round(mlToFlOz(ml) * 2) / 2, 1));
}
