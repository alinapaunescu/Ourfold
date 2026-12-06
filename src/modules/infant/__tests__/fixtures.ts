// Test helpers: care events with readable defaults. Times are UTC instants unless a test says otherwise.
import { instant, timeZoneId } from '@/core/time';

import type { TypedCareData } from '../logic/dataSchemas';
import type { CareEvent } from '../logic/timers';

let counter = 0;

export const ALINA = 'user-alina';
export const ALEX = 'user-alex';
export const CHILD = 'child-ada';
export const TWIN = 'child-ben';

export function care(
  value: TypedCareData,
  startedAt: string,
  endedAt: string | null | undefined = undefined,
  extra: Partial<Omit<CareEvent, 'type' | 'data'>> = {},
): CareEvent {
  counter += 1;
  const start = instant(startedAt);
  return {
    ...value,
    id: extra.id ?? `care-${String(counter).padStart(4, '0')}`,
    childId: extra.childId ?? CHILD,
    startedAt: start,
    // undefined = a moment (ends when it starts); null = running.
    endedAt: endedAt === undefined ? start : endedAt === null ? null : instant(endedAt),
    loggedTz: extra.loggedTz ?? timeZoneId('Europe/Bucharest'),
    loggedBy: extra.loggedBy === undefined ? ALINA : extra.loggedBy,
    editedAt: extra.editedAt ?? null,
    stoppedBy: extra.stoppedBy ?? null,
  };
}

export const sleep = (start: string, end: string | null, extra?: Partial<CareEvent>) =>
  care({ type: 'sleep', data: {} }, start, end, extra);
export const bottle = (start: string, ml: number, extra?: Partial<CareEvent>) =>
  care({ type: 'bottle', data: { ml, content: 'formula' } }, start, undefined, extra);
export const diaper = (start: string, kind: 'wet' | 'dirty' | 'both', extra?: Partial<CareEvent>) =>
  care({ type: 'diaper', data: { kind } }, start, undefined, extra);
