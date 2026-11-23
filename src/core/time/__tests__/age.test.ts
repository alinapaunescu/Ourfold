import * as fc from 'fast-check';

import {
  addDays,
  ageFromDueDateDays,
  calendarDate,
  chronologicalAgeDays,
  correctedAgeDays,
  developmentAge,
  fromEpochDay,
  gestationalAgeAtBirthDays,
  isPreterm,
  milestoneAge,
  toEpochDay,
} from '../index';

const d = (s: string) => calendarDate(s);

describe('child age (§8.3 required cases)', () => {
  it('term baby born on the due date: every age is the same', () => {
    const due = d('2027-05-10');
    const on = d('2027-08-10');
    expect(gestationalAgeAtBirthDays(due, due)).toBe(280);
    expect(isPreterm(due, due)).toBe(false);
    expect(chronologicalAgeDays(due, on)).toBe(92);
    expect(ageFromDueDateDays(due, on)).toBe(92);
    expect(correctedAgeDays(due, due, on)).toBe(92);
  });

  it('born 10 days late: GA 290, age from due date runs 10 days AHEAD of chronological age', () => {
    // The plan's note says "age-from-due < chronological"; for a late baby it is the other way round,
    // because the due date came first. Recorded in docs/progress.md.
    const due = d('2027-05-10');
    const birth = d('2027-05-20');
    const on = d('2027-06-20');
    expect(gestationalAgeAtBirthDays(birth, due)).toBe(290);
    expect(chronologicalAgeDays(birth, on)).toBe(31);
    expect(ageFromDueDateDays(due, on)).toBe(41);
    expect(correctedAgeDays(birth, due, on)).toBe(31); // not preterm, so no correction
  });

  it('preterm at 32w0d: corrected age applies until chronological day 730, then stops', () => {
    const due = d('2027-06-30');
    const birth = addDays(due, -56); // 280 − 56 = 224 days = 32w0d
    expect(gestationalAgeAtBirthDays(birth, due)).toBe(224);
    expect(isPreterm(birth, due)).toBe(true);
    expect(correctedAgeDays(birth, due, addDays(birth, 100))).toBe(44);
    expect(correctedAgeDays(birth, due, addDays(birth, 729))).toBe(673);
    expect(correctedAgeDays(birth, due, addDays(birth, 730))).toBe(730);
  });

  it('36w6d is corrected, 37w0d is not', () => {
    const due = d('2027-06-30');
    const at36w6d = addDays(due, -22); // 258 days
    const at37w0d = addDays(due, -21); // 259 days
    const on = addDays(due, 30);
    expect(gestationalAgeAtBirthDays(at36w6d, due)).toBe(258);
    expect(isPreterm(at36w6d, due)).toBe(true);
    expect(correctedAgeDays(at36w6d, due, on)).toBe(30);
    expect(isPreterm(at37w0d, due)).toBe(false);
    expect(correctedAgeDays(at37w0d, due, on)).toBe(51);
  });

  it('birth on a leap day', () => {
    const birth = d('2028-02-29');
    expect(chronologicalAgeDays(birth, d('2029-02-28'))).toBe(365);
    expect(chronologicalAgeDays(birth, d('2032-02-29'))).toBe(1461);
  });

  it('due date across a year boundary', () => {
    const due = d('2027-12-28');
    expect(ageFromDueDateDays(due, d('2028-01-04'))).toBe(7);
    expect(ageFromDueDateDays(due, d('2027-12-25'))).toBe(-3);
  });

  it('ageFromDueDateDays(due, addDays(due, n)) === n (property)', () => {
    const anyDate = fc
      .integer({ min: toEpochDay(d('2000-01-01')), max: toEpochDay(d('2100-01-01')) })
      .map(fromEpochDay);
    fc.assert(
      fc.property(anyDate, fc.integer({ min: -400, max: 3000 }), (due, n) => {
        return ageFromDueDateDays(due, addDays(due, n)) === n;
      }),
    );
  });
});

describe('developmentAge (always due-date based)', () => {
  it('before the due date: days until due, no development windows yet', () => {
    expect(
      developmentAge({ birthDate: d('2027-05-01'), dueDate: d('2027-06-01') }, d('2027-05-20')),
    ).toEqual({
      kind: 'beforeDue',
      daysUntilDue: 12,
    });
  });

  it('after the due date: age from due date', () => {
    expect(
      developmentAge({ birthDate: d('2027-05-01'), dueDate: d('2027-06-01') }, d('2027-07-01')),
    ).toEqual({
      kind: 'age',
      days: 30,
      basis: 'due',
      dueDateMissing: false,
    });
  });

  it('unknown due date: falls back to the birth date and flags it', () => {
    expect(developmentAge({ birthDate: d('2027-05-01'), dueDate: null }, d('2027-05-31'))).toEqual({
      kind: 'age',
      days: 30,
      basis: 'birth',
      dueDateMissing: true,
    });
  });

  it('no dates at all', () => {
    expect(developmentAge({ birthDate: null, dueDate: null }, d('2027-05-31'))).toEqual({
      kind: 'unknown',
    });
  });
});

describe('milestoneAge (corrected when it applies)', () => {
  it('not born yet', () => {
    expect(milestoneAge({ birthDate: null, dueDate: d('2027-06-01') }, d('2027-05-01'))).toEqual({
      kind: 'notBorn',
    });
    expect(milestoneAge({ birthDate: d('2027-06-01'), dueDate: null }, d('2027-05-01'))).toEqual({
      kind: 'notBorn',
    });
  });

  it('preterm: corrected and says so', () => {
    expect(
      milestoneAge({ birthDate: d('2027-05-05'), dueDate: d('2027-06-30') }, d('2027-08-13')),
    ).toEqual({
      kind: 'age',
      days: 44,
      corrected: true,
      dueDateMissing: false,
    });
  });

  it('term: chronological', () => {
    expect(
      milestoneAge({ birthDate: d('2027-06-30'), dueDate: d('2027-06-30') }, d('2027-07-30')),
    ).toEqual({
      kind: 'age',
      days: 30,
      corrected: false,
      dueDateMissing: false,
    });
  });

  it('due date missing: chronological, flagged', () => {
    expect(milestoneAge({ birthDate: d('2027-06-30'), dueDate: null }, d('2027-07-30'))).toEqual({
      kind: 'age',
      days: 30,
      corrected: false,
      dueDateMissing: true,
    });
  });
});
