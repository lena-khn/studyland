import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase';

interface AuthState {
  ready: boolean;
  session: Session | null;
  user: User | null;
  role: 'member' | 'moderator' | 'admin';
  setRole: (r: AuthState['role']) => void;
}

export const useAuth = create<AuthState>()((set) => ({
  ready: !supabase,
  session: null,
  user: null,
  role: 'member',
  setRole: (role) => set({ role }),
}));

if (supabase) {
  supabase.auth.getSession().then(({ data }) => useAuth.setState({ ready: true, session: data.session, user: data.session?.user ?? null }));
  supabase.auth.onAuthStateChange((_e, session) => useAuth.setState({ session, user: session?.user ?? null, ready: true }));
}

export const isSignedIn = () => !!useAuth.getState().user;
