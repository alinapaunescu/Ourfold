import * as fc from 'fast-check';

import { calendarDate, isValidRrule } from '@/core/time';

import { repeatToRrule, rruleToRepeat, WEEKDAYS, type Repeat, type Weekday } from '../logic/repeat';

const wednesday = calendarDate('2027-03-17');

describe('repeatToRrule / rruleToRepeat', () => {
  it.each<[Repeat, string | null]>([
    [{ kind: 'none' }, null],
    [{ kind: 'daily' }, 'FREQ=DAILY'],
    [{ kind: 'weekly', days: [5, 1, 1] }, 'FREQ=WEEKLY;BYDAY=MO,FR'],
    [{ kind: 'monthly' }, 'FREQ=MONTHLY'],
    [{ kind: 'yearly' }, 'FREQ=YEARLY'],
    [{ kind: 'custom', rrule: 'FREQ=WEEKLY;INTERVAL=2' }, 'FREQ=WEEKLY;INTERVAL=2'],
  ])('%o → %p', (repeat, rrule) => {
    expect(repeatToRrule(repeat, wednesday)).toBe(rrule);
  });

  it('weekly with no days picked repeats on the start date’s weekday', () => {
    expect(repeatToRrule({ kind: 'weekly', days: [] }, wednesday)).toBe('FREQ=WEEKLY;BYDAY=WE');
  });

  it.each<[string | null, Repeat]>([
    [null, { kind: 'none' }],
    ['FREQ=DAILY', { kind: 'daily' }],
    ['freq=monthly', { kind: 'monthly' }],
    ['FREQ=YEARLY', { kind: 'yearly' }],
    ['FREQ=WEEKLY;BYDAY=SU,MO', { kind: 'weekly', days: [1, 7] }],
    ['FREQ=WEEKLY;INTERVAL=2', { kind: 'custom', rrule: 'FREQ=WEEKLY;INTERVAL=2' }],
    ['FREQ=WEEKLY;BYDAY=1MO', { kind: 'custom', rrule: 'FREQ=WEEKLY;BYDAY=1MO' }],
    ['FREQ=DAILY;FREQ=DAILY', { kind: 'custom', rrule: 'FREQ=DAILY;FREQ=DAILY' }],
    ['garbage', { kind: 'custom', rrule: 'garbage' }],
  ])('%p → %o', (rrule, repeat) => {
    expect(rruleToRepeat(rrule)).toEqual(repeat);
  });

  it('property: weekly choices round-trip and always make a valid rule', () => {
    fc.assert(
      fc.property(fc.subarray([...WEEKDAYS], { minLength: 1 }), (days: Weekday[]) => {
        const rrule = repeatToRrule({ kind: 'weekly', days }, wednesday);
        expect(rrule).not.toBeNull();
        expect(isValidRrule(rrule ?? '')).toBe(true);
        expect(rruleToRepeat(rrule)).toEqual({ kind: 'weekly', days: [...days].sort((a, b) => a - b) });
      }),
    );
  });
});
