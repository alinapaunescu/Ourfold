// Timers (elapsed, side switches, stop data, merge), data schemas, history grouping/duplicates and growth units.
import * as fc from 'fast-check';

import { calendarDate, instant, instantFromMillis, instantToMillis, timeZoneId, wallTime } from '@/core/time';

import { stepBottle } from '../components/BottleSheet';
import { lastBottle } from '../components/QuickButtons';

import {
  CARE_TYPES,
  isCareType,
  isTimerType,
  parseCareData,
  serializeCareData,
} from '../logic/dataSchemas';
import {
  formatCm,
  formatKg,
  growthSeries,
  parseDecimal,
  parseGrowthInput,
  sortNewestFirst,
  type Measurement,
} from '../logic/growth';
import { findDuplicates, groupByDay } from '../logic/history';
import {
  activeSide,
  elapsedMs,
  formatElapsed,
  isStillGoing,
  mergeGroups,
  sideSeconds,
  startBreastfeedData,
  stopInstantAt,
  stoppedData,
  switchSide,
} from '../logic/timers';
import { ALEX, ALINA, TWIN, bottle, care, diaper, sleep } from './fixtures';

const at = instant;

describe('timers', () => {
  it('derives elapsed time from the start (never negative) and formats it', () => {
    expect(elapsedMs(at('2026-12-01T10:00:00Z'), at('2026-12-01T10:12:05Z'))).toBe(725_000);
    expect(elapsedMs(at('2026-12-01T10:00:00Z'), at('2026-12-01T09:00:00Z'))).toBe(0);
    expect(formatElapsed(725_000)).toBe('12:05');
    expect(formatElapsed(3_725_000)).toBe('1:02:05');
    expect(formatElapsed(-5)).toBe('0:00');
  });

  it('tracks the side of a breastfeed through switches and splits the seconds on stop', () => {
    const start = at('2026-12-01T10:00:00Z');
    let data = startBreastfeedData('left', start);
    expect(activeSide(data)).toBe('left');
    data = switchSide(data, 'left', start, at('2026-12-01T10:05:00Z'));
    expect(data.switches).toHaveLength(1); // already on the left: unchanged
    data = switchSide(data, 'right', start, at('2026-12-01T10:12:00Z'));
    expect(activeSide(data)).toBe('right');
    expect(data.side).toBe('both');

    const stopped = stoppedData(
      { type: 'breastfeed', data, startedAt: start },
      at('2026-12-01T10:20:00Z'),
    );
    expect(stopped).toEqual({
      type: 'breastfeed',
      data: { ...data, side: 'both', leftSeconds: 720, rightSeconds: 480 },
    });
  });

  it('a one-sided feed stops on that side; switching from a logged side starts at the feed start', () => {
    const start = at('2026-12-01T10:00:00Z');
    const one = stoppedData(
      { type: 'breastfeed', data: startBreastfeedData('right', start), startedAt: start },
      at('2026-12-01T10:09:00Z'),
    );
    expect(one).toMatchObject({ data: { side: 'right', leftSeconds: 0, rightSeconds: 540 } });

    const switched = switchSide({ side: 'left' }, 'right', start, at('2026-12-01T10:04:00Z'));
    expect(sideSeconds(switched, start, at('2026-12-01T10:10:00Z'))).toEqual({
      left: 240,
      right: 360,
    });
  });

  it('side seconds without switches come from the stored totals or the single side', () => {
    const start = at('2026-12-01T10:00:00Z');
    const end = at('2026-12-01T10:10:00Z');
    expect(sideSeconds({ side: 'left', leftSeconds: 100, rightSeconds: 50 }, start, end)).toEqual({
      left: 100,
      right: 50,
    });
    expect(sideSeconds({ side: 'left' }, start, end)).toEqual({ left: 600, right: 0 });
    expect(sideSeconds({ side: 'right' }, start, end)).toEqual({ left: 0, right: 600 });
    expect(sideSeconds({ side: 'both' }, start, end)).toEqual({ left: 0, right: 0 });
  });

  it('switches outside the feed are clamped to it', () => {
    const start = at('2026-12-01T10:00:00Z');
    const data = {
      side: 'both' as const,
      switches: [
        { side: 'left' as const, at: at('2026-12-01T09:59:00Z') },
        { side: 'right' as const, at: at('2026-12-01T10:30:00Z') },
      ],
    };
    expect(sideSeconds(data, start, at('2026-12-01T10:10:00Z'))).toEqual({ left: 600, right: 0 });
  });

  it('property: per-side seconds always add up to the feed length', () => {
    const base = instantToMillis(at('2026-12-01T10:00:00Z'));
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 1, max: 3600 }), { maxLength: 8 }),
        fc.integer({ min: 1, max: 7200 }),
        (gaps, extra) => {
          const start = instantFromMillis(base);
          let data = startBreastfeedData('left', start);
          let t = base;
          gaps.forEach((gap, i) => {
            t += gap * 1000;
            data = switchSide(data, i % 2 === 0 ? 'right' : 'left', start, instantFromMillis(t));
          });
          const end = instantFromMillis(t + extra * 1000);
          const { left, right } = sideSeconds(data, start, end);
          return left + right === Math.round((t + extra * 1000 - base) / 1000);
        },
      ),
    );
  });

  it('other timer types keep their data when stopped', () => {
    const night = sleep('2026-12-01T20:00:00Z', null);
    expect(stoppedData(night, at('2026-12-02T06:00:00Z'))).toEqual({ type: 'sleep', data: {} });
  });

  it('offers to merge two timers of the same child and type, keeping the earliest start', () => {
    const a = sleep('2026-12-01T20:01:00Z', null, { id: 'b', loggedBy: ALEX });
    const b = sleep('2026-12-01T20:00:00Z', null, { id: 'a', loggedBy: ALINA });
    const twin = sleep('2026-12-01T20:00:00Z', null, { childId: TWIN });
    const feed = care({ type: 'breastfeed', data: { side: 'left' } }, '2026-12-01T20:00:00Z', null);
    const stopped = sleep('2026-12-01T19:00:00Z', '2026-12-01T19:30:00Z');
    const groups = mergeGroups([a, b, twin, feed, stopped]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.keep.id).toBe('a');
    expect(groups[0]?.remove.map((e) => e.id)).toEqual(['b']);
    expect(mergeGroups([a])).toEqual([]);
  });
});

describe('data schemas', () => {
  it('knows the ten care types and which ones run as timers', () => {
    expect(CARE_TYPES).toHaveLength(10);
    expect(CARE_TYPES.filter(isTimerType)).toEqual(['breastfeed', 'pump', 'sleep']);
    expect(isCareType('diaper')).toBe(true);
    expect(isCareType('snack')).toBe(false);
  });

  it('parses stored JSON per type and rejects data that does not fit', () => {
    expect(parseCareData('bottle', '{"ml":120,"content":"formula"}')).toEqual({
      type: 'bottle',
      data: { ml: 120, content: 'formula' },
    });
    expect(parseCareData('bottle', '{"ml":0,"content":"formula"}')).toBeNull();
    expect(parseCareData('diaper', '{"kind":"green"}')).toBeNull();
    expect(parseCareData('diaper', 'not json')).toBeNull();
    expect(parseCareData('sleep', null)).toEqual({ type: 'sleep', data: {} });
    expect(parseCareData('bath', {})).toEqual({ type: 'bath', data: {} });
    expect(parseCareData('medication', { name: 'Drops', dose: 1, unit: 'drop' })).toEqual({
      type: 'medication',
      data: { name: 'Drops', dose: 1, unit: 'drop' },
    });
    expect(parseCareData('medication', { name: '', dose: 1, unit: 'drop' })).toBeNull();
    expect(parseCareData('temperature', { celsius: 37.2 })).toEqual({
      type: 'temperature',
      data: { celsius: 37.2 },
    });
    expect(parseCareData('temperature', { celsius: 98.6 })).toBeNull(); // a Fahrenheit number in the Celsius field
    expect(parseCareData('note', { note: '  ' })).toBeNull();
  });

  it('parses switch times as instants', () => {
    const parsed = parseCareData('breastfeed', {
      side: 'left',
      switches: [{ side: 'left', at: '2026-12-01 10:00:00.000Z' }],
    });
    expect(parsed?.type === 'breastfeed' && parsed.data.switches?.[0]?.at).toBe(
      '2026-12-01T10:00:00.000Z',
    );
    expect(
      parseCareData('breastfeed', { side: 'left', switches: [{ side: 'left', at: 'soon' }] }),
    ).toBeNull();
  });

  it('serializes valid data and refuses invalid data', () => {
    expect(serializeCareData({ type: 'diaper', data: { kind: 'wet' } })).toBe('{"kind":"wet"}');
    expect(() =>
      serializeCareData({ type: 'bottle', data: { ml: -1, content: 'formula' } }),
    ).toThrow('invalid bottle data');
  });
});

describe('history', () => {
  const BUCHAREST = timeZoneId('Europe/Bucharest');

  it('groups by the viewer’s local day, newest first', () => {
    const events = [
      bottle('2026-12-01T21:30:00Z', 90), // Dec 1, 23:30
      bottle('2026-12-01T22:30:00Z', 60), // Dec 2, 00:30
      diaper('2026-12-01T08:00:00Z', 'wet'),
    ];
    const days = groupByDay(events, BUCHAREST);
    expect(days.map((day) => day.date)).toEqual([
      calendarDate('2026-12-02'),
      calendarDate('2026-12-01'),
    ]);
    expect(days[1]?.events.map((e) => e.startedAt)).toEqual([
      at('2026-12-01T21:30:00Z'),
      at('2026-12-01T08:00:00Z'),
    ]);
    expect(groupByDay(events, timeZoneId('UTC'))).toHaveLength(1);
  });

  it('hints at duplicates: same child and type within 3 minutes, by different parents', () => {
    const a = diaper('2026-12-01T10:00:00Z', 'wet', { id: 'a', loggedBy: ALINA });
    const b = diaper('2026-12-01T10:02:00Z', 'wet', { id: 'b', loggedBy: ALEX });
    const sameParent = diaper('2026-12-01T10:01:00Z', 'wet', { id: 'c', loggedBy: ALINA });
    const later = diaper('2026-12-01T10:06:00Z', 'wet', { id: 'd', loggedBy: ALEX });
    const twin = diaper('2026-12-01T10:00:30Z', 'wet', { id: 'e', loggedBy: ALEX, childId: TWIN });
    const pairs = findDuplicates([later, b, twin, a, sameParent]);
    expect(pairs.map((p) => p.key)).toEqual(['a|b', 'b|c']);
    expect(pairs[0]?.second.id).toBe('b');
    expect(findDuplicates([a, { ...b, loggedBy: null }])).toEqual([]);
  });
});

describe('growth', () => {
  it('parses decimals with either mark', () => {
    expect(parseDecimal('4,87')).toBe(4.87);
    expect(parseDecimal(' 56 ')).toBe(56);
    expect(parseDecimal('')).toBeNull();
    expect(Number.isNaN(parseDecimal('4.8.7'))).toBe(true);
  });

  it('converts kg/cm to grams/millimetres with the server’s checks', () => {
    expect(parseGrowthInput({ weightKg: '4,87', lengthCm: '56.2', headCm: '' })).toEqual({
      ok: true,
      weightG: 4870,
      lengthMm: 562,
      headMm: null,
    });
    expect(parseGrowthInput({ weightKg: '487', lengthCm: 'abc', headCm: '38' })).toEqual({
      ok: false,
      errors: { weightG: true, lengthMm: true },
    });
    expect(parseGrowthInput({ weightKg: '', lengthCm: '', headCm: '' })).toEqual({
      ok: false,
      errors: { empty: true },
    });
  });

  it('formats stored values back for the form', () => {
    expect(formatKg(4870)).toBe('4.87');
    expect(formatKg(null)).toBe('');
    expect(formatCm(562)).toBe('56.2');
    expect(formatCm(560)).toBe('56');
  });

  const m = (
    id: string,
    on: string,
    weightG: number | null,
    lengthMm: number | null = null,
  ): Measurement => ({
    id,
    childId: 'child',
    measuredOn: calendarDate(on),
    weightG,
    lengthMm,
    headMm: null,
  });

  it('lists newest first and builds a series per field, oldest first', () => {
    const rows = [
      m('2', '2026-11-15', 4200, 540),
      m('1', '2026-10-01', 3400),
      m('3', '2026-12-01', null, 560),
    ];
    expect(sortNewestFirst(rows).map((r) => r.id)).toEqual(['3', '2', '1']);
    expect(growthSeries(rows, 'weightG')).toEqual([
      { day: 0, date: calendarDate('2026-10-01'), value: 3400 },
      { day: 45, date: calendarDate('2026-11-15'), value: 4200 },
    ]);
    expect(growthSeries(rows, 'headMm')).toEqual([]);
  });
});

describe('still going (D8)', () => {
  const feed = (start: string) => care({ type: 'breastfeed', data: startBreastfeedData('left', instant(start)) }, start, null);

  it('asks after 2 h of feeding or 14 h of sleep, only while running', () => {
    const now = instant('2026-12-01T12:00:00Z');
    expect(isStillGoing(feed('2026-12-01T10:00:01Z'), now)).toBe(false);
    expect(isStillGoing(feed('2026-12-01T10:00:00Z'), now)).toBe(true);
    expect(isStillGoing(sleep('2026-11-30T22:00:01Z', null), now)).toBe(false);
    expect(isStillGoing(sleep('2026-11-30T22:00:00Z', null), now)).toBe(true);
    expect(isStillGoing(sleep('2026-11-30T20:00:00Z', '2026-12-01T11:00:00Z'), now)).toBe(false);
    expect(isStillGoing(bottle('2026-11-30T20:00:00Z', 90), now)).toBe(false);
  });

  it('stops at the latest such wall time after the start and not after now, across midnight', () => {
    const tz = timeZoneId('Europe/Bucharest');
    const start = instant('2026-11-30T19:00:00Z'); // 21:00 local
    const now = instant('2026-12-01T10:00:00Z'); // 12:00 local
    expect(stopInstantAt(wallTime('06:10'), start, now, tz)).toBe(instant('2026-12-01T04:10:00Z'));
    expect(stopInstantAt(wallTime('23:30'), start, now, tz)).toBe(instant('2026-11-30T21:30:00Z'));
    expect(stopInstantAt(wallTime('20:00'), start, now, tz)).toBeNull();
    expect(stopInstantAt(wallTime('12:00'), start, now, tz)).toBe(now);
  });

  it('handles the DST change night', () => {
    const tz = timeZoneId('Europe/Bucharest'); // clocks went back 04:00 → 03:00 on 2026-10-25
    const start = instant('2026-10-24T20:00:00Z'); // 23:00 EEST
    const now = instant('2026-10-25T06:00:00Z'); // 08:00 EET
    expect(stopInstantAt(wallTime('07:00'), start, now, tz)).toBe(instant('2026-10-25T05:00:00Z'));
  });
});

describe('bottle in two taps (D8)', () => {
  it('remembers the newest bottle', () => {
    expect(lastBottle([])).toBeNull();
    const older = bottle('2026-12-01T06:00:00Z', 90);
    const newer = care({ type: 'bottle', data: { ml: 120, content: 'breastmilk' } }, '2026-12-01T09:00:00Z');
    expect(lastBottle([older, newer, diaper('2026-12-01T10:00:00Z', 'wet')])).toEqual({
      ml: 120,
      content: 'breastmilk',
    });
  });

  it('steps 10 ml, between 10 and 1000', () => {
    expect(stepBottle(120, 1)).toBe(130);
    expect(stepBottle(120, -1)).toBe(110);
    expect(stepBottle(10, -1)).toBe(10);
    expect(stepBottle(1000, 1)).toBe(1000);
  });
});
