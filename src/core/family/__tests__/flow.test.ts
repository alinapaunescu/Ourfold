// D15: the first-run order (the guards behind Stack.Protected), where "/" sends you, "2 of 5", the life stage's
// children rows, and how a typed invite code is cleaned up.
import { calendarDate } from '@/core/time';

import { joinErrorKey, typedInviteCode } from '../errors';
import {
  emptyDraft,
  onboardingGuards,
  onboardingRoute,
  onboardingStep,
  stageChildren,
  stageReady,
  type OnboardingFacts,
  type OnboardingScreen,
} from '../flow';

const fresh: OnboardingFacts = {
  intent: null,
  hasFamily: false,
  hasProfile: false,
  hasConsent: false,
  hasPreview: false,
  justCreated: false,
  justJoined: false,
};

const open = (facts: Partial<OnboardingFacts>): OnboardingScreen[] => {
  const guards = onboardingGuards({ ...fresh, ...facts });
  return (Object.keys(guards) as OnboardingScreen[]).filter((screen) => guards[screen]).sort();
};

describe('onboarding guards (the order can’t be skipped)', () => {
  it('signed in with no choice yet: only the two ways in', () => {
    expect(open({})).toEqual(['start']);
  });

  it('starting: About you first, then Your data, then the stage and the family', () => {
    expect(open({ intent: 'start' })).toEqual(['about-you', 'start']);
    expect(open({ intent: 'start', hasProfile: true })).toEqual(['about-you', 'consent', 'start']);
    expect(open({ intent: 'start', hasProfile: true, hasConsent: true })).toEqual([
      'about-you',
      'consent',
      'create-family',
      'life-stage',
      'start',
    ]);
  });

  it('consent given but no name yet: the stage stays closed', () => {
    expect(open({ intent: 'start', hasConsent: true })).not.toContain('life-stage');
  });

  it('just created: Invite opens and the stage and family screens close, so a second family can’t be made', () => {
    const screens = open({ intent: 'start', hasProfile: true, hasConsent: true, justCreated: true });
    expect(screens).toContain('invite');
    expect(screens).not.toContain('life-stage');
    expect(screens).not.toContain('create-family');
    expect(screens).not.toContain('start');
  });

  it('joining: the code, then "Join …?" once the code is checked', () => {
    expect(open({ intent: 'join' })).toEqual(['join', 'start']);
    expect(open({ intent: 'join', hasPreview: true })).toEqual(['join', 'join-confirm', 'start']);
  });

  it('joining never reaches the stage or family screens, and About you waits for Join', () => {
    const before = open({ intent: 'join', hasPreview: true, hasProfile: true, hasConsent: true });
    expect(before).not.toContain('about-you');
    expect(before).not.toContain('life-stage');
    expect(before).not.toContain('create-family');
  });

  it('joined: About you and Your data, and no way back to the code', () => {
    expect(open({ intent: 'join', justJoined: true })).toEqual(['about-you']);
    expect(open({ intent: 'join', hasFamily: true, hasProfile: true })).toEqual(['about-you', 'consent']);
  });
});

describe('onboardingRoute (where "/" sends someone in onboarding)', () => {
  it.each<[string, Partial<OnboardingFacts>, string]>([
    ['no choice yet', {}, '/start'],
    ['starting, no name', { intent: 'start' }, '/about-you'],
    ['starting, named', { intent: 'start', hasProfile: true }, '/consent'],
    ['starting, consented', { intent: 'start', hasProfile: true, hasConsent: true }, '/life-stage'],
    ['just created', { intent: 'start', hasProfile: true, hasConsent: true, justCreated: true }, '/invite'],
    ['joining', { intent: 'join' }, '/join'],
    ['joining, code checked', { intent: 'join', hasPreview: true }, '/join-confirm'],
    ['joined, no name', { hasFamily: true }, '/about-you'],
    ['joined, named (e.g. after a restart)', { hasFamily: true, hasProfile: true }, '/consent'],
  ])('%s → %s', (_name, facts, expected) => {
    const route = onboardingRoute({ ...fresh, ...facts });
    expect(route).toBe(expected);
    // Wherever it sends you is open.
    expect(onboardingGuards({ ...fresh, ...facts })[route.slice(1) as OnboardingScreen]).toBe(true);
  });
});

describe('onboardingStep ("2 of 5")', () => {
  it('numbers the steps of starting a family (no trial yet)', () => {
    expect(onboardingStep('about-you', { intent: 'start', hasFamily: false, justCreated: false })).toEqual({
      index: 1,
      total: 5,
    });
    expect(onboardingStep('invite', { intent: 'start', hasFamily: true, justCreated: true })).toEqual({
      index: 5,
      total: 5,
    });
  });

  it('numbers the steps of joining', () => {
    expect(onboardingStep('join-confirm', { intent: 'join', hasFamily: false, justCreated: false })).toEqual({
      index: 2,
      total: 4,
    });
    // After a restart the intent is gone, but having a family you didn't just create means joining.
    expect(onboardingStep('consent', { intent: null, hasFamily: true, justCreated: false })).toEqual({
      index: 4,
      total: 4,
    });
  });

  it('the two ways in are not a numbered step', () => {
    expect(onboardingStep('start', { intent: null, hasFamily: false, justCreated: false })).toBeNull();
  });
});

describe('life stage → fields → children rows', () => {
  const born = calendarDate('2026-10-15');
  const due = calendarDate('2026-11-12');

  it('trying and family with kids add no children and need nothing', () => {
    for (const stage of ['ttc', 'familyWithKids'] as const) {
      expect(stageReady(emptyDraft(stage))).toBe(true);
      expect(stageChildren(emptyDraft(stage), 'Baby')).toEqual([]);
    }
  });

  it('expecting needs the due date and adds the expected baby', () => {
    expect(stageReady(emptyDraft('expecting'))).toBe(false);
    expect(stageChildren({ ...emptyDraft('expecting'), dueDate: due }, 'Baby')).toEqual([
      { name: 'Baby', dueDate: due, birthDate: null },
    ]);
  });

  it('baby is here needs a name and a birth date', () => {
    expect(stageReady({ ...emptyDraft('newBaby'), birthDate: born })).toBe(false);
    expect(stageReady({ ...emptyDraft('newBaby'), babyName: '  ', birthDate: born })).toBe(false);
    expect(stageReady({ ...emptyDraft('newBaby'), babyName: 'Robin' })).toBe(false);
    expect(
      stageChildren({ ...emptyDraft('newBaby'), babyName: ' Robin ', birthDate: born }, 'Baby'),
    ).toEqual([{ name: 'Robin', dueDate: null, birthDate: born }]);
  });

  it('born early keeps the due date; twins share the dates; a blank second name adds no one', () => {
    const twins = { ...emptyDraft('newBaby'), babyName: 'Robin', birthDate: born, babyDueDate: due, secondName: 'Kit' };
    expect(stageChildren(twins, 'Baby')).toEqual([
      { name: 'Robin', dueDate: due, birthDate: born },
      { name: 'Kit', dueDate: due, birthDate: born },
    ]);
    expect(stageChildren({ ...twins, secondName: ' ' }, 'Baby')).toHaveLength(1);
  });

  it('only the chosen stage’s fields count', () => {
    const switched = { ...emptyDraft('newBaby'), babyName: 'Robin', birthDate: born, stage: 'expecting' as const };
    expect(stageReady(switched)).toBe(false);
    expect(stageChildren({ ...switched, stage: 'familyWithKids' }, 'Baby')).toEqual([]);
  });
});

describe('typed invite codes', () => {
  it('upper-cases as typed, drops spaces and stops at 6', () => {
    expect(typedInviteCode('k7 pq2xz9')).toEqual({ code: 'K7PQ2X', lookalike: false });
  });

  it.each(['o', '0', 'i', '1'])('points out %s straight away', (char) => {
    expect(typedInviteCode(`K7${char}`).lookalike).toBe(true);
  });

  it('gives wrong, expired and used codes the same words', () => {
    expect(joinErrorKey('invalid_code')).toBe('onboarding.join.didntWork');
    expect(joinErrorKey('invite_expired')).toBe('onboarding.join.didntWork');
    expect(joinErrorKey('invite_used')).toBe('onboarding.join.didntWork');
    expect(joinErrorKey('too_many_attempts')).toBe('family.error.too_many_attempts');
    expect(joinErrorKey('unexpected')).toBe('family.error.unexpected');
  });
});
