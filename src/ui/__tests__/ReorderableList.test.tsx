import * as fc from 'fast-check';

import { dropIndex, shiftFor } from '../ReorderableList';

describe('dropIndex', () => {
  const heights = [40, 60, 40, 80];

  it.each([
    [0, 0, 0],
    [0, 29, 0],
    [0, 31, 1],
    [0, 101, 2],
    [0, 500, 3],
    [3, -19, 3],
    [3, -21, 2],
    [3, -500, 0],
    [1, -21, 0],
  ])('from %p by %p px → %p', (from, dy, expected) => {
    expect(dropIndex(heights, from, dy)).toBe(expected);
  });

  it('property: stays in range and moves the way the finger moved', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 20, max: 200 }), { minLength: 1, maxLength: 10 }),
        fc.nat(),
        fc.integer({ min: -2000, max: 2000 }),
        (hs, seed, dy) => {
          const from = seed % hs.length;
          const to = dropIndex(hs, from, dy);
          expect(to).toBeGreaterThanOrEqual(0);
          expect(to).toBeLessThan(hs.length);
          if (dy > 0) expect(to).toBeGreaterThanOrEqual(from);
          if (dy < 0) expect(to).toBeLessThanOrEqual(from);
        },
      ),
    );
  });
});

describe('shiftFor', () => {
  it('moves the rows between the old and the new slot aside by the dragged row’s height', () => {
    expect([0, 1, 2, 3].map((i) => shiftFor(i, 0, 2, 40))).toEqual([0, -40, -40, 0]);
    expect([0, 1, 2, 3].map((i) => shiftFor(i, 3, 1, 40))).toEqual([0, 40, 40, 0]);
    expect([0, 1, 2].map((i) => shiftFor(i, 1, 1, 40))).toEqual([0, 0, 0]);
  });
});
