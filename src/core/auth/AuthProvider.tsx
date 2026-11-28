// Keeps the auth store in step with Supabase and refreshes tokens only while the app is in the foreground
// (the pattern from Supabase's React Native guide).
import { useEffect, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAuthStore } from './store';
import { getSupabase } from './supabase';

export function AuthProvider({ children }: { children: ReactNode }) {
  const setSession = useAuthStore((state) => state.setSession);

  useEffect(() => {
    const auth = getSupabase().auth;
    let active = true;

    void auth.getSession().then(({ data }) => {
      if (active) setSession(data.session?.user.id ?? null);
    });
    const { data: listener } = auth.onAuthStateChange((_event, session) => {
      setSession(session?.user.id ?? null);
    });

    const toggleRefresh = (state: string | null | undefined) => {
      void (state === 'active' ? auth.startAutoRefresh() : auth.stopAutoRefresh());
    };
    toggleRefresh(AppState.currentState);
    const appState = AppState.addEventListener('change', toggleRefresh);

    return () => {
      active = false;
      listener.subscription.unsubscribe();
      appState.remove();
    };
  }, [setSession]);

  return children;
}
