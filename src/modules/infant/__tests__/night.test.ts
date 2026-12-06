// D9 logic: "2 h 04 ago", opening the night look by itself once per night, and "Sam stopped it at 03:21".
import { DEFAULT_NIGHT_LOOK, instant, timeZoneId } from '@/core/time';

import { shouldAutoOpenNightLook, sinceParts } from '../logic/night';
import { stoppedByOther } from '../logic/timers';
import { ALEX, ALINA, sleep } from './fixtures';

const BUCHAREST = timeZoneId('Europe/Bucharest');

describe('sinceParts', () => {
  it('reads whole minutes under an hour, then hours and padded minutes', () => {
    expect(sinceParts(0)).toEqual({ minutes: 0 });
    expect(sinceParts(59.9)).toEqual({ minutes: 59 });
    expect(sinceParts(60)).toEqual({ hours: 1, minutes: '00' });
    expect(sinceParts(124)).toEqual({ hours: 2, minutes: '04' });
    expect(sinceParts(-5)).toEqual({ minutes: 0 });
  });
});

describe('shouldAutoOpenNightLook', () => {
  const at = (iso: string) => instant(iso);
  const auto = (now: string, lastShown: string | null, onDuty: boolean | null = null) =>
    shouldAutoOpenNightLook(at(now), BUCHAREST, DEFAULT_NIGHT_LOOK, onDuty, lastShown === null ? null : at(lastShown));

  it('opens in the night window, never by day', () => {
    expect(auto('2026-12-02T01:00:00Z', null)).toBe(true); // 03:00
    expect(auto('2026-12-02T10:00:00Z', null)).toBe(false); // 12:00
  });

  it('opens once per night: after Day look it stays in the day look until the next night', () => {
    expect(auto('2026-12-02T01:00:00Z', '2026-12-01T23:30:00Z')).toBe(false); // shown at 01:30 tonight
    expect(auto('2026-12-02T01:00:00Z', '2026-12-01T01:00:00Z')).toBe(true); // shown last night
  });

  it('a night look opened by hand in the evening does not count for the night', () => {
    expect(auto('2026-12-01T21:00:00Z', '2026-12-01T19:00:00Z')).toBe(true); // 23:00, opened at 21:00
  });

  it('follows the duty rule when there is one (Phase 12)', () => {
    expect(auto('2026-12-02T01:00:00Z', null, false)).toBe(false);
    expect(auto('2026-12-02T10:00:00Z', null, true)).toBe(true);
  });
});

describe('stoppedByOther', () => {
  const now = instant('2026-12-02T01:30:00Z');
  const theirs = sleep('2026-12-02T00:00:00Z', '2026-12-02T01:21:00Z', { id: 'a', stoppedBy: ALEX });
  const older = sleep('2026-12-01T23:00:00Z', '2026-12-02T01:05:00Z', { id: 'b', stoppedBy: ALEX });
  const mine = sleep('2026-12-02T00:00:00Z', '2026-12-02T01:20:00Z', { id: 'c', stoppedBy: ALINA });
  const tooOld = sleep('2026-12-01T22:00:00Z', '2026-12-02T00:59:00Z', { id: 'd', stoppedBy: ALEX });
  const notTapped = sleep('2026-12-02T00:00:00Z', '2026-12-02T01:25:00Z', { id: 'e', stoppedBy: ALEX });
  const running = sleep('2026-12-02T00:00:00Z', null, { id: 'f' });
  const events = [older, theirs, mine, tooOld, notTapped, running];
  const tapped = new Set(['a', 'b', 'c', 'd', 'f']);

  it('lists the stops this phone made that the partner made first, newest first, for 30 minutes', () => {
    expect(stoppedByOther(events, tapped, ALINA, now).map((event) => event.id)).toEqual(['a', 'b']);
  });

  it('is empty when this phone stopped nothing', () => {
    expect(stoppedByOther(events, new Set(), ALINA, now)).toEqual([]);
  });
});
