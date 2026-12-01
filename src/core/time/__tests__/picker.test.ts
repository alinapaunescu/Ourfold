import * as fc from 'fast-check';

import {
  calendarDate,
  calendarDateToPickerValue,
  formatCalendarDate,
  formatCalendarDateLong,
  formatWallTime,
  fromEpochDay,
  pickerValueToCalendarDate,
  pickerValueToWallTime,
  wallTime,
  wallTimeFromMinutes,
  wallTimeToPickerValue,
} from '@/core/time';

describe('date picker bridge', () => {
  it.each([
    ['2028-02-29', Date.UTC(2028, 1, 29)],
    ['2027-01-01', Date.UTC(2027, 0, 1)],
    ['1970-01-01', 0],
    ['1969-12-31', -86_400_000],
  ])('%s maps to UTC midnight', (input, ms) => {
    expect(calendarDateToPickerValue(calendarDate(input)).getTime()).toBe(ms);
  });

  it('ignores the time of day the picker returns within the UTC day', () => {
    expect(pickerValueToCalendarDate(new Date(Date.UTC(2027, 2, 28, 23, 59, 59)))).toBe('2027-03-28');
    expect(pickerValueToCalendarDate(new Date(Date.UTC(2027, 2, 28, 0, 0, 0)))).toBe('2027-03-28');
  });

  it('round-trips every date (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: -700_000, max: 2_900_000 }), (epochDay) => {
        const date = fromEpochDay(epochDay);
        expect(pickerValueToCalendarDate(calendarDateToPickerValue(date))).toBe(date);
      }),
    );
  });
});

describe('formatCalendarDate', () => {
  it('shows the same day in every device zone', () => {
    expect(formatCalendarDate(calendarDate('2028-02-29'), 'en-US')).toBe('Feb 29, 2028');
    expect(formatCalendarDate(calendarDate('2027-01-01'), 'en-US')).toBe('Jan 1, 2027');
  });
});

describe('time picker bridge and time formatting', () => {
  it.each([
    ['00:00', 0],
    ['09:30', 570 * 60_000],
    ['23:59', 1439 * 60_000],
  ])('%s maps to that UTC time on 1970-01-01', (input, ms) => {
    expect(wallTimeToPickerValue(wallTime(input)).getTime()).toBe(ms);
  });

  it('reads the UTC time of day of any picker value, whatever its date', () => {
    expect(pickerValueToWallTime(new Date(Date.UTC(2027, 2, 14, 7, 5, 59)))).toBe('07:05');
    expect(pickerValueToWallTime(new Date(Date.UTC(1969, 11, 31, 23, 0)))).toBe('23:00');
  });

  it('round-trips every minute of the day (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1439 }), (minutes) => {
        const time = wallTimeFromMinutes(minutes);
        expect(pickerValueToWallTime(wallTimeToPickerValue(time))).toBe(time);
      }),
    );
  });

  it('formats times and long dates without the device zone shifting them', () => {
    expect(formatWallTime(wallTime('21:05'), 'en-GB')).toBe('21:05');
    expect(formatWallTime(wallTime('21:00'), 'en-US')).toMatch(/^9:00\sPM$/);
    expect(formatCalendarDateLong(calendarDate('2028-02-29'), false, 'en-US')).toBe('Tue, Feb 29');
    expect(formatCalendarDateLong(calendarDate('2027-01-01'), true, 'en-US')).toBe('Fri, Jan 1, 2027');
  });
});
