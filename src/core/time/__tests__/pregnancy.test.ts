import * as fc from 'fast-check';

import {
  addDays,
  calendarDate,
  checkDueDate,
  dueDateFor,
  dueDateFromConception,
  dueDateFromIvfTransfer,
  dueDateFromLmp,
  fromEpochDay,
  gestationalAgeDays,
  pregnancyProgress,
  TimeValueError,
  toEpochDay,
  trimester,
  weeksAndDays,
} from '../index';

const d = (s: string) => calendarDate(s);

describe('due date (§8.4)', () => {
  it('from LMP: + 280 days, adjusted by cycle length − 28', () => {
    expect(dueDateFromLmp(d('2027-01-01'))).toBe('2027-10-08');
    expect(dueDateFromLmp(d('2027-01-01'), 32)).toBe('2027-10-12');
    expect(dueDateFromLmp(d('2027-01-01'), 21)).toBe('2027-10-01');
    expect(dueDateFromLmp(d('2028-01-01'))).toBe('2028-10-07'); // leap year
  });

  it.each([19, 46, 28.5])('rejects cycle length %d', (length) => {
    expect(() => dueDateFromLmp(d('2027-01-01'), length)).toThrow(TimeValueError);
  });

  it('from conception (+266) and IVF transfers (day 5: +261, day 3: +263)', () => {
    expect(dueDateFromConception(d('2027-01-15'))).toBe('2027-10-08');
    expect(dueDateFromIvfTransfer(d('2027-01-20'), 5)).toBe('2027-10-08');
    expect(dueDateFromIvfTransfer(d('2027-01-18'), 3)).toBe('2027-10-08');
  });

  it('dueDateFor dispatches on the method; ultrasound and manual are taken as entered', () => {
    expect(dueDateFor('lmp', d('2027-01-01'), 30)).toBe('2027-10-10');
    expect(dueDateFor('conception', d('2027-01-15'))).toBe('2027-10-08');
    expect(dueDateFor('ivf_day3', d('2027-01-18'))).toBe('2027-10-08');
    expect(dueDateFor('ivf_day5', d('2027-01-20'))).toBe('2027-10-08');
    expect(dueDateFor('ultrasound', d('2027-10-03'))).toBe('2027-10-03');
    expect(dueDateFor('manual', d('2027-10-03'))).toBe('2027-10-03');
  });
});

describe('gestational age', () => {
  const due = d('2027-10-08');

  it('is 280 − days until the due date, shown as weeks + days', () => {
    expect(gestationalAgeDays(due, due)).toBe(280);
    expect(gestationalAgeDays(due, addDays(due, -80))).toBe(200);
    expect(weeksAndDays(200)).toEqual({ weeks: 28, days: 4 });
    expect(weeksAndDays(0)).toEqual({ weeks: 0, days: 0 });
  });

  it.each([
    [97, 1],
    [98, 2],
    [195, 2],
    [196, 3],
  ])('GA %i days is trimester %i', (ga, t) => {
    expect(trimester(ga)).toBe(t);
  });

  it('past the due date and post-term (42w0d)', () => {
    expect(pregnancyProgress(due, addDays(due, 1))).toMatchObject({
      daysPastDue: 1,
      postTerm: false,
    });
    expect(pregnancyProgress(due, addDays(due, 13))).toMatchObject({
      gestationalDays: 293,
      postTerm: false,
    });
    expect(pregnancyProgress(due, addDays(due, 14))).toEqual({
      gestationalDays: 294,
      weeks: 42,
      days: 0,
      trimester: 3,
      daysPastDue: 14,
      postTerm: true,
    });
    expect(pregnancyProgress(due, addDays(due, -100))).toMatchObject({
      gestationalDays: 180,
      daysPastDue: 0,
      trimester: 2,
    });
  });

  it('gestationalAgeDays(due, due − n) === 280 − n (property)', () => {
    const anyDate = fc
      .integer({ min: toEpochDay(d('2000-01-01')), max: toEpochDay(d('2100-01-01')) })
      .map(fromEpochDay);
    fc.assert(
      fc.property(anyDate, fc.integer({ min: -60, max: 300 }), (dueDate, n) => {
        return gestationalAgeDays(dueDate, addDays(dueDate, -n)) === 280 - n;
      }),
    );
  });
});

describe('due date limits for an active pregnancy', () => {
  const today = d('2027-03-01');
  it.each([
    [300, 'ok'],
    [301, 'too_far_ahead'],
    [-30, 'ok'],
    [-31, 'too_far_past'],
  ])('due date %i days from today: %s', (offset, expected) => {
    expect(checkDueDate(addDays(today, offset), today)).toBe(expected);
  });
});
