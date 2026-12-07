// The first-run order (D15, ourfold-onboarding.html). Pure, so the order is tested without a navigator.
//
// Starting a family:  welcome → sign in → about-you → consent → life-stage → create-family → invite → Today
// Joining one:        welcome → sign in → join → join-confirm → about-you → consent → Today
//
// The guards (Stack.Protected in the onboarding layout) only stop skipping ahead: a screen opens once everything
// it needs is there. Going back stays possible. The trial screens (M-phases) slot in later.
import type { CalendarDate } from '@/core/time';

import type { ChildInput } from './repo';

export type OnboardingIntent = 'start' | 'join';

export type OnboardingScreen =
  | 'invite'
  | 'start'
  | 'join'
  | 'join-confirm'
  | 'about-you'
  | 'consent'
  | 'life-stage'
  | 'create-family';

export interface OnboardingFacts {
  /** "Start a family" or "I have an invite code", from the welcome screen or an invite link. Memory only. */
  intent: OnboardingIntent | null;
  /** The family has synced down to this phone. */
  hasFamily: boolean;
  /** Your name is saved. */
  hasProfile: boolean;
  hasConsent: boolean;
  /** preview_invite() answered for the code you typed. */
  hasPreview: boolean;
  /** You created a family in this run and haven't left the Invite step yet. */
  justCreated: boolean;
  /** You tapped Join in this run (the family may not have synced yet). */
  justJoined: boolean;
}

export function onboardingGuards(facts: OnboardingFacts): Record<OnboardingScreen, boolean> {
  const { intent, hasFamily, hasProfile, hasConsent, hasPreview, justCreated, justJoined } = facts;
  const inFamily = hasFamily || justCreated || justJoined;
  const aboutYou = intent === 'start' || hasFamily || justJoined;
  const stage = intent === 'start' && !inFamily && hasProfile && hasConsent;
  return {
    invite: justCreated,
    start: !inFamily,
    join: intent === 'join' && !inFamily,
    'join-confirm': intent === 'join' && hasPreview && !hasFamily,
    'about-you': aboutYou,
    consent: aboutYou && hasProfile,
    'life-stage': stage,
    'create-family': stage,
  };
}

/** Where someone in onboarding belongs right now (the "/" redirect, e.g. after signing in or a restart). */
export function onboardingRoute(facts: OnboardingFacts): `/${OnboardingScreen}` {
  if (facts.justCreated) return '/invite';
  if (facts.hasFamily || facts.justJoined) return facts.hasProfile ? '/consent' : '/about-you';
  if (facts.intent === 'join') return facts.hasPreview ? '/join-confirm' : '/join';
  if (facts.intent === 'start') {
    if (!facts.hasProfile) return '/about-you';
    if (!facts.hasConsent) return '/consent';
    return '/life-stage';
  }
  return '/start';
}

const START_STEPS: readonly OnboardingScreen[] = ['about-you', 'consent', 'life-stage', 'create-family', 'invite'];
const JOIN_STEPS: readonly OnboardingScreen[] = ['join', 'join-confirm', 'about-you', 'consent'];

/** "2 of 5": which step this screen is on the person's path, or null when it isn't a numbered step. */
export function onboardingStep(
  screen: OnboardingScreen,
  facts: Pick<OnboardingFacts, 'intent' | 'hasFamily' | 'justCreated'>,
): { index: number; total: number } | null {
  const joining = facts.intent === 'join' || (facts.intent === null && facts.hasFamily && !facts.justCreated);
  const steps = joining ? JOIN_STEPS : START_STEPS;
  const index = steps.indexOf(screen);
  return index < 0 ? null : { index: index + 1, total: steps.length };
}

/** The life stages offered in onboarding; each is a preset (presets.ts). "custom" stays in Settings. */
export type OnboardingStage = 'ttc' | 'expecting' | 'newBaby' | 'familyWithKids';
export const ONBOARDING_STAGES: readonly OnboardingStage[] = ['ttc', 'expecting', 'newBaby', 'familyWithKids'];

/** What "Where is your family right now?" collected. Only the fields of the chosen stage are used. */
export interface StageDraft {
  stage: OnboardingStage;
  /** Expecting: the due date. */
  dueDate: CalendarDate | null;
  /** Baby is here. */
  babyName: string;
  birthDate: CalendarDate | null;
  /** "Born early? Add the due date". */
  babyDueDate: CalendarDate | null;
  /** "Twins? Add a second baby": null until asked for. */
  secondName: string | null;
}

export const emptyDraft = (stage: OnboardingStage): StageDraft => ({
  stage,
  dueDate: null,
  babyName: '',
  birthDate: null,
  babyDueDate: null,
  secondName: null,
});

const nameOk = (name: string) => name.trim().length >= 1 && name.trim().length <= 60;

/** Whether Continue is on: Expecting needs the due date; Baby is here needs a name and a birth date. */
export function stageReady(draft: StageDraft): boolean {
  if (draft.stage === 'expecting') return draft.dueDate !== null;
  if (draft.stage === 'newBaby') return nameOk(draft.babyName) && draft.birthDate !== null;
  return true;
}

/**
 * The children rows creating the family adds. An expected baby has no name yet, so it gets `unbornName` ("Baby"),
 * which can be changed in Settings › Family. A second baby shares the birth and due dates; a blank second name adds
 * no one.
 */
export function stageChildren(draft: StageDraft, unbornName: string): ChildInput[] {
  if (!stageReady(draft)) return [];
  if (draft.stage === 'expecting') return [{ name: unbornName, dueDate: draft.dueDate, birthDate: null }];
  if (draft.stage !== 'newBaby') return [];
  const babies = [draft.babyName, draft.secondName ?? ''].filter(nameOk);
  return babies.map((name) => ({ name: name.trim(), dueDate: draft.babyDueDate, birthDate: draft.birthDate }));
}
