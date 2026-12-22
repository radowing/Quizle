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

/** The streak to show: the stored one, or 0 once a whole day has been missed. */
export function visibleStreak(streak, lastKey, todayKey) {
  return lastKey && lastKey >= addDaysToDateStr(todayKey, -1) ? streak : 0;
}
