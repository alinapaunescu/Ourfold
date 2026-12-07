// What the first run remembers between its screens (D15). Memory only: after a restart the "/" redirect picks
// the right screen again from what is saved (profile, consent, family), and anything else is simply asked again.
import { create } from 'zustand';

import type { InvitePreview } from './api';
import type { OnboardingIntent, StageDraft } from './flow';

interface OnboardingState {
  intent: OnboardingIntent | null;
  draft: StageDraft | null;
  /** The code typed on "Enter your invite code" and what preview_invite() said about it. */
  preview: { code: string; preview: InvitePreview } | null;
  /** The family created in this run; keeps the Invite step on screen until "Do this later" or "Open Ourfold". */
  createdFamilyId: string | null;
  /** Join was tapped in this run; About you follows once the family has synced. */
  joined: boolean;
  setIntent: (intent: OnboardingIntent | null) => void;
  setDraft: (draft: StageDraft | null) => void;
  setPreview: (preview: OnboardingState['preview']) => void;
  setCreatedFamilyId: (id: string | null) => void;
  setJoined: (joined: boolean) => void;
  reset: () => void;
}

const initial = { intent: null, draft: null, preview: null, createdFamilyId: null, joined: false };

export const useOnboardingStore = create<OnboardingState>()((set) => ({
  ...initial,
  setIntent: (intent) => set({ intent }),
  setDraft: (draft) => set({ draft }),
  setPreview: (preview) => set({ preview }),
  setCreatedFamilyId: (createdFamilyId) => set({ createdFamilyId }),
  setJoined: (joined) => set({ joined }),
  reset: () => set(initial),
}));
