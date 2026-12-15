import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase';

interface AuthState {
  ready: boolean;
  session: Session | null;
  user: User | null;
  role: 'member' | 'moderator' | 'admin';
  /**
   * The age group the server has for this account. undefined: not read yet · null: never answered
   * (the server then treats the account as a teen, so it is asked before any shared room) · 'unknown':
   * the server couldn't be read.
   */
  serverAge: 'child' | 'teen' | 'adult' | 'unknown' | null | undefined;
  setRole: (r: AuthState['role']) => void;
}

export const useAuth = create<AuthState>()((set) => ({
  ready: !supabase,
  session: null,
  user: null,
  role: 'member',
  serverAge: undefined,
  setRole: (role) => set({ role }),
}));

if (supabase) {
  supabase.auth.getSession().then(({ data }) => useAuth.setState({ ready: true, session: data.session, user: data.session?.user ?? null }));
  supabase.auth.onAuthStateChange((_e, session) => useAuth.setState({ session, user: session?.user ?? null, ready: true }));
}

/** another account (or none): what we knew about the last one's age no longer applies */
useAuth.subscribe((s, before) => {
  if (s.user?.id !== before.user?.id && s.serverAge !== undefined) useAuth.setState({ serverAge: undefined });
});

export const isSignedIn = () => !!useAuth.getState().user;
