/**
 * auth.ts — Phase 4
 *
 * Central auth helper. All components import from here rather than calling
 * supabase.auth directly so the no-supabase fallback stays in one place.
 */
import { supabase } from './supabase';
import type { User, AuthChangeEvent, Session } from '@supabase/supabase-js';

export type { User };

const TOKEN_KEY = 'dream-room-owner-token';

// ---------------------------------------------------------------------------
// Sign-up / Sign-in / Sign-out
// ---------------------------------------------------------------------------

export async function signUpWithEmail(email: string, password: string) {
  if (!supabase) throw new Error('Supabase not configured');
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  return data;
}

export async function signInWithEmail(email: string, password: string) {
  if (!supabase) throw new Error('Supabase not configured');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  // Claim anonymous rooms immediately after sign-in.
  await claimAnonymousRooms();
  return data;
}

export async function signInWithMagicLink(email: string) {
  if (!supabase) throw new Error('Supabase not configured');
  const redirectTo = typeof window !== 'undefined'
    ? `${window.location.origin}/auth`
    : undefined;
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } });
  if (error) throw error;
}

export async function signOut() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

// ---------------------------------------------------------------------------
// Session helpers
// ---------------------------------------------------------------------------

export async function getUser(): Promise<User | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data?.user ?? null;
}

export async function getSession(): Promise<Session | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session ?? null;
}

export function onAuthChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void
) {
  if (!supabase) return { data: { subscription: { unsubscribe: () => undefined } } };
  return supabase.auth.onAuthStateChange(callback);
}

// ---------------------------------------------------------------------------
// Migration: claim anonymous rooms that belong to this browser.
// ---------------------------------------------------------------------------

export async function claimAnonymousRooms() {
  if (!supabase) return;
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  try {
    await supabase.rpc('claim_anonymous_rooms', { p_owner_token: token });
  } catch {
    // Non-fatal — rooms stay anonymous if this fails.
    console.warn('[auth] claim_anonymous_rooms failed silently');
  }
}
