import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** null when StudyLand runs in fully-local mode (no credentials configured). */
export const supabase: SupabaseClient | null =
  url && anon ? createClient(url, anon, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;

export const cloudEnabled = supabase !== null;
export const SITE_URL = (import.meta.env.VITE_SITE_URL as string | undefined) || (typeof location !== 'undefined' ? location.origin : 'https://studyland.app');
