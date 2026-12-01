// Running timers (§7, Phase 7 task 5). Elapsed time is always derived from started_at and "now", never counted in
// state (the app gets suspended). A breastfeed timer keeps the side in use as a list of switches, so per-side
// seconds are computed when it stops, on whichever phone stops it.
import { instantToMillis, type Instant, type TimeZoneId } from '@/core/time';

import type { BreastfeedData, CareType, Side, TypedCareData } from './dataSchemas';

/** One care entry as the app sees it (the repo's parsed row). */
export type CareEvent = TypedCareData & {
  id: string;
  childId: string;
  startedAt: Instant;
  /** null = a running timer. */
  endedAt: Instant | null;
  loggedTz: TimeZoneId;
  loggedBy: string | null;
  editedAt: Instant | null;
};

export function elapsedMs(startedAt: Instant, now: Instant): number {
  return Math.max(0, instantToMillis(now) - instantToMillis(startedAt));
}

/** "12:05" or "1:02:05" for a running timer. */
export function formatElapsed(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(secs)}` : `${minutes}:${pad(secs)}`;
}

/** The side a breastfeed is on now (timer) or ended on; null when unknown (e.g. "both" logged afterwards). */
export function activeSide(data: BreastfeedData): Side | null {
  const last = data.switches?.at(-1);
  if (last) return last.side;
  return data.side === 'both' ? null : data.side;
}

/** Data for a new breastfeed timer on `side`. */
export function startBreastfeedData(side: Side, at: Instant): BreastfeedData {
  return { side, switches: [{ side, at }] };
}

/** Switches a running breastfeed to `side` at `at`. Unchanged when it's already on that side. */
export function switchSide(
  data: BreastfeedData,
  side: Side,
  startedAt: Instant,
  at: Instant,
): BreastfeedData {
  if (activeSide(data) === side) return data;
  const first = data.switches ?? (data.side === 'both' ? [] : [{ side: data.side, at: startedAt }]);
  return { ...data, side: 'both', switches: [...first, { side, at }] };
}

/** Seconds on each side between `startedAt` and `endedAt`, from the switches (or the stored totals). */
export function sideSeconds(
  data: BreastfeedData,
  startedAt: Instant,
  endedAt: Instant,
): { left: number; right: number } {
  const switches = data.switches;
  if (!switches || switches.length === 0) {
    const total = Math.round(elapsedMs(startedAt, endedAt) / 1000);
    if (data.leftSeconds !== undefined || data.rightSeconds !== undefined) {
      return { left: data.leftSeconds ?? 0, right: data.rightSeconds ?? 0 };
    }
    if (data.side === 'left') return { left: total, right: 0 };
    if (data.side === 'right') return { left: 0, right: total };
    return { left: 0, right: 0 };
  }
  const start = instantToMillis(startedAt);
  const end = instantToMillis(endedAt);
  const totals = { left: 0, right: 0 };
  switches.forEach((entry, index) => {
    const next = switches[index + 1];
    const from = Math.min(Math.max(instantToMillis(entry.at), start), end);
    const to = Math.min(Math.max(next ? instantToMillis(next.at) : end, from), end);
    totals[entry.side] += to - from;
  });
  return { left: Math.round(totals.left / 1000), right: Math.round(totals.right / 1000) };
}

/** The data a timer stores when it stops at `endedAt` (breastfeeds get their per-side seconds). */
export function stoppedData(
  event: Pick<CareEvent, 'startedAt'> & TypedCareData,
  endedAt: Instant,
): TypedCareData {
  if (event.type !== 'breastfeed') return { type: event.type, data: event.data } as TypedCareData;
  const { left, right } = sideSeconds(event.data, event.startedAt, endedAt);
  const side =
    left > 0 && right > 0 ? 'both' : right > 0 ? 'right' : left > 0 ? 'left' : event.data.side;
  return {
    type: 'breastfeed',
    data: { ...event.data, side, leftSeconds: left, rightSeconds: right },
  };
}

export interface MergeGroup {
  childId: string;
  type: CareType;
  /** The earliest-started timer, which stays. */
  keep: CareEvent;
  /** The others, which "merge" soft-deletes. */
  remove: CareEvent[];
}

/**
 * Timers of the same child and type running at once (both parents started one offline, §7). The UI offers to
 * merge them: keep the earliest start, delete the others.
 */
export function mergeGroups(running: readonly CareEvent[]): MergeGroup[] {
  const groups = new Map<string, CareEvent[]>();
  for (const event of running) {
    if (event.endedAt !== null) continue;
    const key = `${event.childId}|${event.type}`;
    groups.set(key, [...(groups.get(key) ?? []), event]);
  }
  const result: MergeGroup[] = [];
  for (const events of groups.values()) {
    if (events.length < 2) continue;
    const sorted = [...events].sort(
      (a, b) =>
        instantToMillis(a.startedAt) - instantToMillis(b.startedAt) || (a.id < b.id ? -1 : 1),
    );
    const [keep, ...remove] = sorted;
    if (keep) result.push({ childId: keep.childId, type: keep.type, keep, remove });
  }
  return result;
}
