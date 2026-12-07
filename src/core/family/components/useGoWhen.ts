// Moving on in the first run (D15). The onboarding guards read the saved facts (profile, consent, family) and the
// first-run store, and a guard that has just opened is only known to the navigator after its own effects have run,
// which is after this screen's (children's effects run first). Navigating straight away reaches a stale navigator,
// which restarts the onboarding stack with no way back. So a screen arms this; once `ready` is true it navigates on
// the next tick, after the navigator has caught up.
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

export function useGoWhen(ready: boolean, href: Href, mode: 'push' | 'replace' = 'push'): () => void {
  const router = useRouter();
  const [armed, setArmed] = useState(0);
  const done = useRef(0);
  useEffect(() => {
    if (armed === 0 || !ready || done.current === armed) return;
    const timer = setTimeout(() => {
      done.current = armed;
      if (mode === 'replace') router.replace(href);
      else router.push(href);
    }, 0);
    return () => clearTimeout(timer);
  }, [armed, ready, href, mode, router]);
  return () => setArmed((count) => count + 1);
}
