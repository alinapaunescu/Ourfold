// The entry editor's pure part: form text → care data, wall times → instants (viewer's zone, next-day ends, DST).
import { calendarDate, instant, timeZoneId, wallTime } from '@/core/time';

import { buildCareData, buildTimes, emptyFields, fieldsFromEvent, wallTimesOf } from '../logic/entryForm';
import { startBreastfeedData } from '../logic/timers';
import { bottle, care, diaper, sleep } from './fixtures';

const BUCHAREST = timeZoneId('Europe/Bucharest');
const NOW = instant('2026-12-01T20:00:00Z');

describe('buildCareData', () => {
  it('builds each type from the form', () => {
    const f = emptyFields();
    expect(buildCareData('bottle', { ...f, ml: '120', content: 'breastmilk' })).toEqual({
      ok: true,
      value: { type: 'bottle', data: { ml: 120, content: 'breastmilk' } },
    });
    expect(buildCareData('diaper', { ...f, kind: 'both', note: ' blowout ' })).toEqual({
      ok: true,
      value: { type: 'diaper', data: { kind: 'both', note: 'blowout' } },
    });
    expect(buildCareData('breastfeed', { ...f, side: 'both', leftMinutes: '10', rightMinutes: '7,5' })).toEqual({
      ok: true,
      value: { type: 'breastfeed', data: { side: 'both', leftSeconds: 600, rightSeconds: 450 } },
    });
    expect(
      buildCareData('medication', { ...f, medName: 'Drops', dose: '2.5', unit: 'ml', interval: '6' }),
    ).toEqual({
      ok: true,
      value: { type: 'medication', data: { name: 'Drops', dose: 2.5, unit: 'ml', minIntervalHours: 6 } },
    });
    expect(buildCareData('temperature', { ...f, celsius: '37,4' })).toEqual({
      ok: true,
      value: { type: 'temperature', data: { celsius: 37.4 } },
    });
    expect(buildCareData('solids', { ...f, food: 'Pear' })).toMatchObject({ ok: true });
    expect(buildCareData('sleep', { ...f, location: 'Cot' })).toMatchObject({ ok: true });
    expect(buildCareData('pump', { ...f, ml: '' })).toMatchObject({ ok: true });
    expect(buildCareData('bath', f)).toEqual({ ok: true, value: { type: 'bath', data: {} } });
    expect(buildCareData('note', { ...f, note: 'First smile' })).toMatchObject({ ok: true });
  });

  it('reports missing, non-numeric and out-of-range fields', () => {
    const f = emptyFields();
    expect(buildCareData('bottle', f)).toEqual({ ok: false, errors: { ml: 'required' } });
    expect(buildCareData('bottle', { ...f, ml: 'lots' })).toEqual({ ok: false, errors: { ml: 'number' } });
    expect(buildCareData('temperature', { ...f, celsius: '98.6' })).toEqual({
      ok: false,
      errors: { celsius: 'range' },
    });
    expect(buildCareData('medication', { ...f, dose: '0', interval: '0' })).toEqual({
      ok: false,
      errors: { medName: 'required', unit: 'required', dose: 'range', interval: 'range' },
    });
    expect(buildCareData('note', f)).toEqual({ ok: false, errors: { note: 'required' } });
  });

  it('keeps a running feed’s side switches when the minutes are left empty', () => {
    const start = instant('2026-12-01T19:00:00Z');
    const running = care({ type: 'breastfeed', data: startBreastfeedData('right', start) }, start, null);
    const result = buildCareData('breastfeed', { ...fieldsFromEvent(running, NOW), note: 'sleepy' }, running);
    expect(result).toEqual({
      ok: true,
      value: { type: 'breastfeed', data: { ...running.data, note: 'sleepy' } },
    });
  });

  it('fills the form from an entry and round-trips it', () => {
    const entries = [
      bottle('2026-12-01T08:00:00Z', 90),
      diaper('2026-12-01T08:00:00Z', 'dirty'),
      sleep('2026-12-01T08:00:00Z', '2026-12-01T09:00:00Z'),
      care({ type: 'medication', data: { name: 'Drops', dose: 1, unit: 'drop' } }, '2026-12-01T08:00:00Z'),
      care({ type: 'temperature', data: { celsius: 37 } }, '2026-12-01T08:00:00Z'),
      care({ type: 'pump', data: { ml: 60, side: 'both' } }, '2026-12-01T08:00:00Z', '2026-12-01T08:20:00Z'),
      care({ type: 'solids', data: { food: 'Pear' } }, '2026-12-01T08:00:00Z'),
      care({ type: 'note', data: { note: 'Hi' } }, '2026-12-01T08:00:00Z'),
      care({ type: 'bath', data: {} }, '2026-12-01T08:00:00Z'),
    ];
    for (const entry of entries) {
      expect(buildCareData(entry.type, fieldsFromEvent(entry, NOW))).toEqual({
        ok: true,
        value: { type: entry.type, data: entry.data },
      });
    }
    const feed = care(
      { type: 'breastfeed', data: { side: 'both', leftSeconds: 600, rightSeconds: 300 } },
      '2026-12-01T08:00:00Z',
      '2026-12-01T08:15:00Z',
    );
    expect(fieldsFromEvent(feed, NOW)).toMatchObject({ side: 'both', leftMinutes: '10', rightMinutes: '5' });
  });
});

describe('buildTimes', () => {
  const base = { date: calendarDate('2026-12-01'), tz: BUCHAREST, now: NOW, running: false };

  it('a moment ends when it starts; times are in the viewer’s zone', () => {
    expect(buildTimes({ ...base, type: 'diaper', start: wallTime('08:30'), end: wallTime('08:30') })).toEqual({
      ok: true,
      startedAt: instant('2026-12-01T06:30:00.000Z'),
      endedAt: instant('2026-12-01T06:30:00.000Z'),
      nextDay: false,
    });
  });

  it('an end before the start is the next day (a night’s sleep)', () => {
    const night = buildTimes({
      ...base,
      date: calendarDate('2026-11-30'),
      type: 'sleep',
      start: wallTime('21:00'),
      end: wallTime('06:30'),
    });
    expect(night).toEqual({
      ok: true,
      startedAt: instant('2026-11-30T19:00:00.000Z'),
      endedAt: instant('2026-12-01T04:30:00.000Z'),
      nextDay: true,
    });
  });

  it('a running timer has no end', () => {
    expect(
      buildTimes({ ...base, type: 'breastfeed', running: true, start: wallTime('21:50'), end: wallTime('21:50') }),
    ).toMatchObject({ ok: true, endedAt: null });
  });

  it('refuses times in the future', () => {
    expect(buildTimes({ ...base, type: 'diaper', start: wallTime('23:00'), end: wallTime('23:00') })).toEqual({
      ok: false,
      error: 'future',
    });
    expect(buildTimes({ ...base, type: 'sleep', start: wallTime('21:00'), end: wallTime('23:00') })).toEqual({
      ok: false,
      error: 'future',
    });
  });

  it('a night across the spring-forward change keeps the real duration', () => {
    const result = buildTimes({
      date: calendarDate('2027-03-27'),
      tz: BUCHAREST,
      now: instant('2027-03-29T00:00:00Z'),
      running: false,
      type: 'sleep',
      start: wallTime('21:00'),
      end: wallTime('07:00'),
    });
    expect(result).toMatchObject({
      ok: true,
      startedAt: instant('2027-03-27T19:00:00.000Z'),
      endedAt: instant('2027-03-28T04:00:00.000Z'),
    });
  });

  it('reads an instant back as the form’s date and time', () => {
    expect(wallTimesOf(instant('2026-12-01T22:30:00Z'), BUCHAREST)).toEqual({
      date: calendarDate('2026-12-02'),
      time: wallTime('00:30'),
    });
  });
});
