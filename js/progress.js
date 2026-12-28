// Day progress and streaks: localStorage for everyone, Supabase too for
// signed-in players.

import { state } from './state.js';
import { getTodayKey } from './dates.js';
import { nextStreak, mergeStreaks, visibleStreak } from './streak.js';
import { getSupabase, fetchStreakRow } from './supabase.js';
import * as storage from './storage.js';
import { renderStreak } from './render/header.js';
import { syncReminder } from './reminder.js';

export function saveProgress() {
  storage.storeAnswers(state.todayKey, state.answers);
  if (state.isFinished) {
    storage.markFinished(state.todayKey);
    storage.rememberDayCategories(state.todayKey, state.todayData.categories.map(c => c.name));
    updateStreak();
    syncReminder(); // no reminder today
  }
}

export function loadProgress() {
  const answers = storage.loadAnswers(state.todayKey);
  if (answers) state.answers = answers;
}

export const hasPlayedToday = () => storage.isFinished(state.todayKey);

function updateStreak() {
  if (state.edition.preview) return;

  // Kept for signed-in players too, so the badge stays right if Supabase is unreachable
  const { streak, streak_last, owner } = storage.loadStreak();
  const me   = storage.getUserId();
  const days = owner === me ? nextStreak(streak, streak_last, state.todayKey) : 1;
  storage.storeStreak({ streak: days, streak_last: state.todayKey }, me);
  renderStreak();

  const user = storage.getSavedUser();
  if (user) syncStreak(user, state.todayKey); // async, fire-and-forget
}

/** The streak to show in the header. */
export function getStreak() {
  const { streak, streak_last, owner } = storage.loadStreak();
  if (owner && owner !== storage.getUserId()) return 0; // the previous player's, until the new one's arrives
  return visibleStreak(streak, streak_last, getTodayKey());
}

/**
 * Brings the player's streak up to date in the database and on this device.
 * `playedDay` is a day they have just finished. Never throws.
 */
export async function syncStreak(user, playedDay = null) {
  try {
    const saved = await fetchStreakRow(user.id);
    const db    = { streak: saved.streak ?? 0, streak_last: saved.streak_last };

    // This device's streak counts if it's theirs, or if a new account is taking
    // over the one played before signing in. Never another player's.
    const { owner, ...local } = storage.loadStreak();
    const isTheirs = owner === String(user.id) || (owner === '' && !db.streak_last);
    let streak = isTheirs ? mergeStreaks(db, local) : db;
    if (playedDay && (!streak.streak_last || streak.streak_last < playedDay)) {
      streak = { streak: nextStreak(streak.streak, streak.streak_last, playedDay), streak_last: playedDay };
    }

    if (storage.getUserId() === String(user.id)) { // still the one playing
      storage.storeStreak(streak, String(user.id));
      renderStreak();
    }
    if (streak.streak === db.streak && streak.streak_last === db.streak_last) return;

    const { error } = await (await getSupabase())
      .from('users')
      .update(streak)
      .eq('id', user.id);
    if (error) throw error;
  } catch (e) {
    console.error('Failed to sync the streak with Supabase:', e);
  }
}
