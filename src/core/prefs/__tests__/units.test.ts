// Display units (D12): stored values stay metric; conversions round-trip, and the display rounds as bottles and
// scales are read (nearest ounce with 16 oz carrying into a pound, fl oz to the half).
import * as fc from 'fast-check';

import {
  flOzToMl,
  formatLength,
  formatVolume,
  formatWeight,
  formatWeightChange,
  gramsToPounds,
  inchesToMm,
  mlToFlOz,
  mmToInches,
  poundsAndOunces,
  poundsToGrams,
  trimNumber,
  type UnitText,
} from '../units';

const text: UnitText = {
  kg: (value) => `${value} kg`,
  lbOz: (lb, oz) => `${lb} lb ${oz} oz`,
  oz: (oz) => `${oz} oz`,
  cm: (value) => `${value} cm`,
  inch: (value) => `${value} in`,
  ml: (value) => `${value} ml`,
  flOz: (value) => `${value} fl oz`,
};

describe('conversions round-trip', () => {
  const amount = fc.double({ min: 0, max: 1_000_000, noNaN: true });
  it.each<[string, (x: number) => number, (x: number) => number]>([
    ['grams ↔ pounds', gramsToPounds, poundsToGrams],
    ['mm ↔ inches', mmToInches, inchesToMm],
    ['ml ↔ fl oz', mlToFlOz, flOzToMl],
  ])('%s', (_, there, back) => {
    fc.assert(
      fc.property(amount, (value) => {
        expect(back(there(value))).toBeCloseTo(value, 6);
      }),
    );
  });

  it('uses the exact definitions', () => {
    expect(poundsToGrams(1)).toBe(453.59237);
    expect(inchesToMm(1)).toBe(25.4);
    expect(flOzToMl(1)).toBeCloseTo(29.5735, 4);
  });
});

describe('poundsAndOunces', () => {
  it.each<[number, number, number]>([
    [0, 0, 0],
    [3500, 7, 11], // 123.46 oz → 7 lb 11 oz
    [4870, 10, 12], // 171.78 oz → 172 oz
    [453.59237, 1, 0],
    [453.59237 - 5, 1, 0], // 15.82 oz rounds up to 16 and carries into a pound
    [-50, 0, 0],
  ])('%s g → %s lb %s oz', (grams, pounds, ounces) => {
    expect(poundsAndOunces(grams)).toEqual({ pounds, ounces });
  });

  it('the ounces are always 0–15 and the total is within half an ounce', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 50_000, noNaN: true }), (grams) => {
        const { pounds, ounces } = poundsAndOunces(grams);
        expect(ounces).toBeGreaterThanOrEqual(0);
        expect(ounces).toBeLessThan(16);
        expect(Math.abs((pounds * 16 + ounces) * (453.59237 / 16) - grams)).toBeLessThanOrEqual(453.59237 / 32 + 1e-9);
      }),
    );
  });
});

describe('display rounding', () => {
  it.each<[number, number, string]>([
    [4.87, 2, '4.87'],
    [4.876, 2, '4.88'],
    [56, 1, '56'],
    [56.04, 1, '56'],
    [-0.01, 1, '0'],
  ])('trimNumber(%s, %s) = %s', (value, places, expected) => {
    expect(trimNumber(value, places)).toBe(expected);
  });

  it('weights', () => {
    expect(formatWeight(4870, 'kg', text)).toBe('4.87 kg');
    expect(formatWeight(3500, 'kg', text)).toBe('3.5 kg');
    expect(formatWeight(4870, 'lb', text)).toBe('10 lb 12 oz');
    expect(formatWeight(300, 'lb', text)).toBe('11 oz');
  });

  it('weight changes are signed', () => {
    expect(formatWeightChange(300, 'kg', text)).toBe('+0.3 kg');
    expect(formatWeightChange(-510, 'lb', text)).toBe('−1 lb 2 oz');
    expect(formatWeightChange(0, 'kg', text)).toBe('0 kg');
  });

  it('lengths follow the weight choice', () => {
    expect(formatLength(560, 'kg', text)).toBe('56 cm');
    expect(formatLength(565, 'kg', text)).toBe('56.5 cm');
    expect(formatLength(560, 'lb', text)).toBe('22 in');
    expect(formatLength(500, 'lb', text)).toBe('19.7 in');
  });

  it('volumes: whole ml, or fl oz to the nearest half', () => {
    expect(formatVolume(120, 'ml', text)).toBe('120 ml');
    expect(formatVolume(119.6, 'ml', text)).toBe('120 ml');
    expect(formatVolume(120, 'oz', text)).toBe('4 fl oz');
    expect(formatVolume(135, 'oz', text)).toBe('4.5 fl oz');
    expect(formatVolume(150, 'oz', text)).toBe('5 fl oz');
  });
});
