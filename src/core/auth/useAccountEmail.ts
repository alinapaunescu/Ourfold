// The signed-in account's email address, read from the local session (no network), for Settings › You (D12).
import { useEffect, useState } from 'react';

import { getSupabase } from './supabase';

export function useAccountEmail(): string | null {
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void getSupabase()
      .auth.getSession()
      .then(({ data }) => {
        if (active) setEmail(data.session?.user.email ?? null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return email;
}
