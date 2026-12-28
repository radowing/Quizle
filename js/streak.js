// Streak rules. Pure functions; storage and Supabase sync live in progress.js.

import { addDaysToDateStr, daysBetween } from './dates.js';

/**
 * The streak after finishing `todayKey`, given the stored streak and the day
 * it was last extended: +1 the day after, back to 1 after a gap, unchanged on
 * the same day. With no previous day it starts at 1.
 */
export function nextStreak(streak, lastKey, todayKey) {
  if (!lastKey) return 1;
  const diff = daysBetween(lastKey, todayKey);
  if (diff === 1) return streak + 1;
  if (diff > 1) return 1;
  return streak;
}

/**
 * Brings together what the database and this device know about one player's
 * streak: { streak, streak_last }. The later day wins. When that is the
 * device's (it finished a quiz while the database was out of reach), the
 * streak is whatever either of them can account for on that day.
 */
export function mergeStreaks(saved, local) {
  if (!local.streak_last || (saved.streak_last && saved.streak_last >= local.streak_last)) return saved;
  return {
    streak:      Math.max(local.streak, nextStreak(saved.streak, saved.streak_last, local.streak_last)),
    streak_last: local.streak_last,
  };
}

/** The streak to show: the stored one, or 0 once a whole day has been missed. */
export function visibleStreak(streak, lastKey, todayKey) {
  return lastKey && lastKey >= addDaysToDateStr(todayKey, -1) ? streak : 0;
}
