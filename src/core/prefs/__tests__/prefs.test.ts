// Per-person prefs (D4): reading a stored config, merging a patch, and the row write (create, update, undelete).
import {
  DEFAULT_NIGHT_LOOK_CHOICE,
  DEFAULT_NOTIFICATIONS,
  mergePrefs,
  nightLookPrefsOf,
  parsePrefs,
  PREFS_MODULE_ID,
  prefsRowId,
  resolvePrefs,
} from '../prefs';
import { writePrefs } from '../repo';

jest.mock('@/core/db', () => ({}));
jest.mock('@/core/auth', () => ({}));

describe('parsePrefs', () => {
  it.each([
    [null, {}],
    ['', {}],
    ['not json', {}],
    ['{"pinned": 3}', {}],
    ['{"pinned": "lists", "homeOrder": ["lists", "infant"]}', { pinned: 'lists', homeOrder: ['lists', 'infant'] }],
    ['{"pinned": null}', { pinned: null }],
    ['{"theme": "dark"}', { theme: 'dark' }],
    ['{"weightUnit": "lb", "volumeUnit": "oz", "weekStart": "sun"}', { weightUnit: 'lb', volumeUnit: 'oz', weekStart: 'sun' }],
    ['{"weightUnit": "stone"}', {}],
    ['{"nightLook": {"mode": "off", "from": "22:00", "to": "06:00"}}', { nightLook: { mode: 'off', from: '22:00', to: '06:00' } }],
    ['{"nightLook": {"mode": "window", "from": "25:00", "to": "06:00"}}', {}],
    ['{"notifications": {"hideDetails": true}}', { notifications: { hideDetails: true } }],
  ])('%s', (config, expected) => {
    expect(parsePrefs(config)).toEqual(expected);
  });
});

it('mergePrefs replaces patched keys and keeps the rest, including unknown ones', () => {
  expect(mergePrefs({ pinned: 'infant', homeOrder: ['infant'], theme: 'dark' }, { pinned: null })).toEqual({
    pinned: null,
    homeOrder: ['infant'],
    theme: 'dark',
  });
});

it('the row id is deterministic per user', () => {
  expect(prefsRowId('u1')).toBe(prefsRowId('u1'));
  expect(prefsRowId('u1')).not.toBe(prefsRowId('u2'));
});

describe('writePrefs', () => {
  type Existing = { id: string; config: string | null; deleted_at: string | null } | null;
  function fakeTx(existing: Existing) {
    const calls: { sql: string; params: unknown[] }[] = [];
    const tx = {
      execute: async (sql: string, params: unknown[] = []) => {
        calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
      },
      // Test double at the PowerSync boundary: the row shape the query selects.
      getOptional: async <T,>() => existing as T | null,
    };
    return { tx, calls };
  }
  const now = '2027-03-17T10:00:00.000Z';

  it('creates the row with the deterministic id on the first write', async () => {
    const { tx, calls } = fakeTx(null);
    await writePrefs(tx, 'u1', { pinned: 'lists' }, now);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.sql).toMatch(/^INSERT INTO module_settings/);
    expect(calls[0]?.params).toEqual([prefsRowId('u1'), PREFS_MODULE_ID, 'u1', '{"pinned":"lists"}', 'u1', now]);
  });

  it('merges into the stored config', async () => {
    const { tx, calls } = fakeTx({ id: 'r1', config: '{"pinned":"infant","theme":"dark"}', deleted_at: null });
    await writePrefs(tx, 'u1', { homeOrder: ['chores'] }, now);
    expect(calls).toEqual([
      {
        sql: 'UPDATE module_settings SET config = ? WHERE id = ?',
        params: ['{"pinned":"infant","theme":"dark","homeOrder":["chores"]}', 'r1'],
      },
    ]);
  });

  it('undeletes a deleted row and starts from a clean config', async () => {
    const { tx, calls } = fakeTx({ id: 'r1', config: '{"pinned":"infant"}', deleted_at: now });
    await writePrefs(tx, 'u1', { pinned: null }, now);
    expect(calls).toEqual([
      {
        sql: 'UPDATE module_settings SET config = ?, deleted_at = NULL WHERE id = ?',
        params: ['{"pinned":null}', 'r1'],
      },
    ]);
  });
});

describe('resolvePrefs (D12)', () => {
  it('fills the defaults: metric, Monday, night look 22–06, partner logs off', () => {
    const resolved = resolvePrefs({});
    expect(resolved.weightUnit).toBe('kg');
    expect(resolved.volumeUnit).toBe('ml');
    expect(resolved.weekStart).toBe('mon');
    expect(resolved.nightLook).toEqual(DEFAULT_NIGHT_LOOK_CHOICE);
    expect(resolved.notifications).toEqual(DEFAULT_NOTIFICATIONS);
    expect(DEFAULT_NOTIFICATIONS.partnerLogs).toBe(false);
    expect(DEFAULT_NOTIFICATIONS.hideDetails).toBe(false);
  });

  it('keeps stored switches and defaults the missing ones', () => {
    const resolved = resolvePrefs({ notifications: { hideDetails: true, tasks: false } });
    expect(resolved.notifications).toEqual({ ...DEFAULT_NOTIFICATIONS, hideDetails: true, tasks: false });
  });

  it('night look "off" has no window; "window" keeps its hours', () => {
    expect(nightLookPrefsOf({ mode: 'off', from: '22:00', to: '06:00' }).window).toBeNull();
    const on = nightLookPrefsOf({ mode: 'window', from: '21:00', to: '07:00' });
    expect(on.window).toEqual({ from: '21:00', to: '07:00' });
  });
});
