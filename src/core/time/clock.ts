// "Now" is always injected (R25). Production code receives `systemClock`; tests use FixedClock.
import type { CalendarDate, Instant, TimeZoneId } from './types';
import { addMinutes, instant, instantFromMillis, localDateOf } from './zones';

export interface Clock {
  now(): Instant;
  /** The calendar day it currently is in `tz`. */
  today(tz: TimeZoneId): CalendarDate;
}

export const systemClock: Clock = {
  now: () => instantFromMillis(Date.now()),
  today: (tz) => localDateOf(instantFromMillis(Date.now()), tz),
};

/** A clock that only moves when told to. */
export class FixedClock implements Clock {
  private current: Instant;

  constructor(start: Instant | string) {
    this.current = instant(start);
  }

  now(): Instant {
    return this.current;
  }

  today(tz: TimeZoneId): CalendarDate {
    return localDateOf(this.current, tz);
  }

  set(to: Instant | string): void {
    this.current = instant(to);
  }

  advanceMinutes(minutes: number): void {
    this.current = addMinutes(this.current, minutes);
  }
}
