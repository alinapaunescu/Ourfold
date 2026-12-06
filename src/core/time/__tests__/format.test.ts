import { createInstance, type i18n as I18n } from 'i18next';

import en from '../../i18n/en.json';
import {
  addMinutes,
  calendarDate,
  formatAge,
  formatChildAge,
  formatDaysPastDue,
  formatDuration,
  formatGestationalAge,
  formatRelative,
  formatUntilDue,
  instant,
  type Translate,
} from '../index';

let i18n: I18n;
let t: Translate;

beforeAll(async () => {
  i18n = createInstance();
  await i18n.init({
    lng: 'en',
    resources: { en: { translation: en } },
    interpolation: { escapeValue: false },
  });
  t = i18n.t; // the real i18next function must fit the Translate type
});

const d = (s: string) => calendarDate(s);
const now = instant('2027-06-01T12:00:00Z');

describe('formatRelative', () => {
  it.each([
    [0, 'just now'],
    [-1, '1 min ago'],
    [-59, '59 min ago'],
    [-60, '1 h ago'],
    [-1439, '23 h ago'],
    [-1440, '1 day ago'],
    [-4320, '3 days ago'],
    [10, 'in 10 min'],
    [120, 'in 2 h'],
    [2880, 'in 2 days'],
  ])('%i minutes from now → %j', (offset, text) => {
    expect(formatRelative(addMinutes(now, offset), now, t)).toBe(text);
  });
});

describe('formatDuration', () => {
  it.each([
    [0, '0 min'],
    [45, '45 min'],
    [90, '1 h 30 min'],
    [120, '2 h'],
    [-5, '0 min'],
  ])('%i → %j', (minutes, text) => {
    expect(formatDuration(minutes, t)).toBe(text);
  });
});

describe('formatAge', () => {
  it.each([
    ['2027-06-01', '2027-06-01', '0 days old'],
    ['2027-06-01', '2027-06-02', '1 day old'],
    ['2027-06-01', '2027-06-14', '13 days old'],
    ['2027-06-01', '2027-06-15', '2 weeks old'],
    ['2027-06-01', '2027-08-30', '12 weeks old'],
    ['2027-06-01', '2027-09-01', '3 months old'],
    ['2028-02-29', '2029-02-28', '12 months old'],
    ['2027-06-01', '2029-06-01', '2 years old'],
    ['2027-06-01', '2029-07-15', '2 years 1 month old'],
    ['2027-06-01', '2030-10-01', '3 years 4 months old'],
  ])('from %s to %s → %j', (start, on, text) => {
    expect(formatAge(d(start), d(on), t)).toBe(text);
  });
});

describe('pregnancy and due-date text', () => {
  it('formats weeks + days, days past due and time until due', () => {
    expect(formatGestationalAge(200, t)).toBe('28w 4d');
    expect(formatDaysPastDue(1, t)).toBe('1 day past due date');
    expect(formatDaysPastDue(3, t)).toBe('3 days past due date');
    expect(formatUntilDue(1, t)).toBe('1 day until due date');
    expect(formatUntilDue(6, t)).toBe('6 days until due date');
    expect(formatUntilDue(7, t)).toBe('1 week until due date');
    expect(formatUntilDue(20, t)).toBe('2 weeks until due date');
  });
});

describe('formatChildAge (D8: born early shows both ages)', () => {
  const child = (birth: string | null, due: string | null) => ({
    birthDate: birth === null ? null : d(birth),
    dueDate: due === null ? null : d(due),
  });

  it.each([
    // Born on time, or without a due date: the age alone.
    [child('2027-06-01', '2027-06-10'), '2027-08-10', '10 weeks old'],
    [child('2027-06-01', null), '2027-08-10', '10 weeks old'],
    // 22 days early (more than 3 weeks): both, the corrected age counted from the due date.
    [child('2027-06-01', '2027-06-23'), '2027-08-10', '10 weeks · 6 weeks corrected'],
    // Before the due date: how long until it.
    [child('2027-06-01', '2027-07-15'), '2027-06-22', '3 weeks · 3 weeks until due date'],
    // From two years on, the age alone.
    [child('2027-06-01', '2027-07-15'), '2029-06-02', '2 years old'],
    // Not born yet.
    [child(null, '2027-07-15'), '2027-06-22', ''],
  ])('%j on %s → %j', (c, on, text) => {
    expect(formatChildAge(c, d(on), t)).toBe(text);
  });

  it('exactly 3 weeks early is not corrected (the 37-week line)', () => {
    expect(formatChildAge(child('2027-06-01', '2027-06-22'), d('2027-08-10'), t)).toBe('10 weeks old');
  });
});
