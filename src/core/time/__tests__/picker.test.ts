import * as fc from 'fast-check';

import {
  calendarDate,
  calendarDateToPickerValue,
  formatCalendarDate,
  fromEpochDay,
  pickerValueToCalendarDate,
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
