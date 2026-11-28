// Deep link target for ourfold://join/CODE. Keeps the code for the join screen and moves on.
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { useInviteStore } from '../inviteStore';

export default function JoinLinkScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const setPendingCode = useInviteStore((state) => state.setPendingCode);
  useEffect(() => {
    if (typeof code === 'string') setPendingCode(code);
  }, [code, setPendingCode]);
  return <Redirect href="/" />;
}
