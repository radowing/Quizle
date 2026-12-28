// Day progress and streaks: localStorage for everyone, Supabase too for
// signed-in players.

import { state } from './state.js';
import { getTodayKey, daysBetween } from './dates.js';
import { nextStreak, visibleStreak } from './streak.js';
import { getSupabase, fetchStreakRow } from './supabase.js';
import * as storage from './storage.js';
import { renderStreak } from './render/header.js';
import { syncReminder } from './reminder.js';

let supabaseStreak = null; // cached { streak, streak_last } for signed-in users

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
export const hasSavedToday  = () => storage.isSaved(state.todayKey);

function updateStreak() {
  if (state.edition.preview) return;

  // Kept for signed-in players too, so the badge stays right if Supabase is unreachable
  const { streak, streak_last } = storage.loadStreak();
  storage.storeStreak(nextStreak(streak, streak_last, state.todayKey), state.todayKey);
  renderStreak();

  const user = storage.getSavedUser();
  if (user) updateStreakInSupabase(user); // async, fire-and-forget
}

/** The streak to show in the header. */
export function getStreak() {
  const { streak, streak_last } = supabaseStreak ?? storage.loadStreak();
  return visibleStreak(streak, streak_last, getTodayKey());
}

export async function fetchUserStreak(user) {
  try {
    const data = await fetchStreakRow(user.id);
    supabaseStreak = { streak: data.streak ?? 0, streak_last: data.streak_last };
    // Mirror the authoritative DB value locally to prevent a streak counter
    // flicker on the next page load.
    storage.storeStreak(supabaseStreak.streak, data.streak_last);
    renderStreak();
  } catch (e) {
    console.error('Failed to fetch streak from Supabase:', e);
  }
}

export async function updateStreakInSupabase(user) {
  try {
    const data = await fetchStreakRow(user.id);
    const todayKey = state.todayKey;
    const lastKey  = data.streak_last;

    if (lastKey && daysBetween(lastKey, todayKey) === 0) {
      // Same day — update local cache but skip the DB write
      supabaseStreak = { streak: data.streak ?? 0, streak_last: lastKey };
      renderStreak();
      return;
    }
    // No previous date recorded: start at 1 rather than inflate an unknown gap
    const streak = nextStreak(data.streak ?? 0, lastKey, todayKey);

    const { error } = await (await getSupabase())
      .from('users')
      .update({ streak, streak_last: todayKey })
      .eq('id', user.id);
    if (error) throw error;

    supabaseStreak = { streak, streak_last: todayKey };
    renderStreak();
  } catch (e) {
    console.error('Failed to update streak in Supabase:', e);
  }
}
