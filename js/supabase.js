// Lazy Supabase client. The quiz itself never depends on it.

import {
  SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_JS_URL, SUPABASE_JS_SRI,
  SUPABASE_LOAD_TIMEOUT_MS, SUPABASE_UNAVAILABLE_MSG,
} from './config.js';

export class SupabaseUnavailableError extends Error {}

let supabasePromise = null;

/**
 * Loads supabase-js on first use and resolves to the shared client.
 * A failed load is forgotten, so the next call retries.
 */
export function getSupabase() {
  supabasePromise ??= loadSupabase().catch(err => {
    supabasePromise = null;
    throw err;
  });
  return supabasePromise;
}

function loadSupabase() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fail = reason => {
      clearTimeout(timer);
      script.remove();
      console.warn('Supabase is unavailable:', reason);
      reject(new SupabaseUnavailableError(reason));
    };
    const timer = setTimeout(() => fail('supabase-js timed out'), SUPABASE_LOAD_TIMEOUT_MS);

    script.onload = () => {
      clearTimeout(timer);
      try {
        resolve(window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY));
      } catch (e) {
        fail(e.message);
      }
    };
    script.onerror     = () => fail('supabase-js failed to load');
    script.src         = SUPABASE_JS_URL;
    script.integrity   = SUPABASE_JS_SRI;
    script.crossOrigin = 'anonymous';
    document.head.appendChild(script);
  });
}

/** Picks the message to show when a Supabase-backed action fails. */
export function supabaseErrorMessage(err, fallback) {
  return err instanceof SupabaseUnavailableError ? SUPABASE_UNAVAILABLE_MSG : fallback;
}

/** Calls a database function (supabase/migrations/) and returns its result (rows, or an object). */
export async function rpc(name, args) {
  const { data, error } = await (await getSupabase()).rpc(name, args);
  if (error) throw error;
  return data || [];
}

/** A user's stored streak: { streak, streak_last }. */
export async function fetchStreakRow(userId) {
  const { data, error } = await (await getSupabase())
    .from('users').select('streak, streak_last').eq('id', userId).single();
  if (error) throw error;
  return data;
}

/** Every score the user has saved: [{ day, score }]. */
export async function fetchUserScores(userId) {
  const { data, error } = await (await getSupabase())
    .from('scores').select('score, played_at').eq('user_id', userId);
  if (error) throw error;
  return (data || []).map(r => ({ day: String(r.played_at).slice(0, 10), score: r.score }));
}

/** The user's score for a day, or null. */
export async function fetchScoreForDay(userId, day) {
  const { data } = await (await getSupabase())
    .from('scores').select('score, played_at').eq('user_id', userId).eq('played_at', day).maybeSingle();
  return data;
}
