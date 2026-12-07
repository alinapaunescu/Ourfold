// Deep link target for ourfold://join/CODE. Keeps the code for the join screen (filled in there) and moves on;
// "/" then leads to "Sign in to join" or straight to the code (D15).
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { isWellFormedInviteCode } from '../api';
import { useInviteStore } from '../inviteStore';
import { useOnboardingStore } from '../onboardingStore';

export default function JoinLinkScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const pendingCode = useInviteStore((state) => state.pendingCode);
  const setPendingCode = useInviteStore((state) => state.setPendingCode);
  const setIntent = useOnboardingStore((state) => state.setIntent);
  useEffect(() => {
    if (typeof code !== 'string') return;
    setPendingCode(code);
    setIntent('join');
  }, [code, setPendingCode, setIntent]);
  // Redirect only once the code is kept, so "/" already knows about it.
  const waiting = typeof code === 'string' && isWellFormedInviteCode(code) && pendingCode === null;
  return waiting ? null : <Redirect href="/" />;
}
