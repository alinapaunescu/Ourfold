// Branded string types for every kind of time value the app stores (execution_plan.md §8.1, R21).
// A plain string can't be passed where a CalendarDate is expected: it must go through a constructor
// below, which validates it. That is what keeps "2027-2-1" or a local time without a zone out of the data.

declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

/** A day on the calendar with no time or zone: 'YYYY-MM-DD'. Birthdays, due dates, all-day events. */
export type CalendarDate = Brand<string, 'CalendarDate'>;

/** A moment in time, canonical UTC ISO string: 'YYYY-MM-DDTHH:mm:ss.sssZ'. */
export type Instant = Brand<string, 'Instant'>;

/** Wall-clock date and time with no zone: 'YYYY-MM-DDTHH:mm'. Meaningful only together with a TimeZoneId. */
export type LocalDateTime = Brand<string, 'LocalDateTime'>;

/** Wall-clock time of day: 'HH:mm' (00:00–23:59). */
export type WallTime = Brand<string, 'WallTime'>;

/** An IANA time zone name the runtime knows, e.g. 'Europe/Bucharest'. */
export type TimeZoneId = Brand<string, 'TimeZoneId'>;

/** Whole days since 1970-01-01 (that day is 0). Integer arithmetic, no time zones involved. */
export type EpochDay = number;

/** Thrown when a value can't be turned into a valid time type. `input` is the rejected value. */
export class TimeValueError extends Error {
  readonly kind: string;
  readonly input: string;

  constructor(kind: string, input: string) {
    super(`invalid ${kind}: ${JSON.stringify(input)}`);
    this.name = 'TimeValueError';
    this.kind = kind;
    this.input = input;
  }
}
