import { calendarDate } from '@/core/time';

import { validateChild } from '../components/ChildForm';
import { decideGate, type GateFacts } from '../gate';
import { useInviteStore } from '../inviteStore';
import { changedColumns } from '../repo';

describe('decideGate', () => {
  const ready: GateFacts = {
    authStatus: 'signedIn',
    hasSynced: true,
    familyLoading: false,
    hasFamily: true,
    consentLoading: false,
    hasConsent: true,
  };

  it.each<[string, Partial<GateFacts>, string]>([
    ['auth still loading', { authStatus: 'loading' }, 'loading'],
    ['signed out (whatever the local data says)', { authStatus: 'signedOut', hasSynced: false }, 'signedOut'],
    ['sync state not read yet', { hasSynced: undefined }, 'loading'],
    ['never synced', { hasSynced: false, hasFamily: false }, 'syncing'],
    ['queries loading', { familyLoading: true }, 'loading'],
    ['no family yet', { hasFamily: false }, 'onboarding'],
    ['family but no consent', { hasConsent: false }, 'onboarding'],
    ['family and consent', {}, 'app'],
    ['just created or joined: the last steps stay on screen (D15)', { finishing: true }, 'onboarding'],
  ])('%s', (_name, change, expected) => {
    expect(decideGate({ ...ready, ...change })).toBe(expected);
  });
});

describe('changedColumns', () => {
  const before = { name: 'Robin', due_date: '2026-10-01', birth_date: null };

  it('returns only what changed (field-level last write wins)', () => {
    expect(changedColumns(before, { ...before, name: 'Rob' })).toEqual({ name: 'Rob' });
    expect(changedColumns(before, { ...before, birth_date: '2026-09-17' })).toEqual({ birth_date: '2026-09-17' });
    expect(changedColumns(before, { ...before, due_date: null })).toEqual({ due_date: null });
    expect(changedColumns(before, before)).toEqual({});
  });
});

describe('validateChild', () => {
  it.each<[string, Parameters<typeof validateChild>[0], ReturnType<typeof validateChild>]>([
    ['name and due date', { name: 'Robin', dueDate: calendarDate('2027-05-01'), birthDate: null }, null],
    ['name and birth date', { name: 'Robin', dueDate: null, birthDate: calendarDate('2026-09-17') }, null],
    ['blank name', { name: '   ', dueDate: calendarDate('2027-05-01'), birthDate: null }, 'name'],
    ['name too long', { name: 'x'.repeat(61), dueDate: calendarDate('2027-05-01'), birthDate: null }, 'name'],
    ['no dates (the database requires one)', { name: 'Robin', dueDate: null, birthDate: null }, 'date'],
  ])('%s', (_name, input, expected) => {
    expect(validateChild(input)).toBe(expected);
  });
});

describe('invite deep links', () => {
  afterEach(() => useInviteStore.getState().setPendingCode(null));

  it('keeps a well-formed code, normalised', () => {
    useInviteStore.getState().setPendingCode(' abc 234 ');
    expect(useInviteStore.getState().pendingCode).toBe('ABC234');
  });

  it('drops a malformed code', () => {
    useInviteStore.getState().setPendingCode('NOPE');
    expect(useInviteStore.getState().pendingCode).toBeNull();
    useInviteStore.getState().setPendingCode('ABC10O'); // ambiguous characters are never issued
    expect(useInviteStore.getState().pendingCode).toBeNull();
  });
});
