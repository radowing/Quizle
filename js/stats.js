// Player statistics. Pure functions; js/stats-screen.js gathers the data
// (localStorage, question files, Supabase) and draws the screen.

import { daysBetween } from './dates.js';

export const STANDARD_TOTAL   = 9;  // questions on a normal day: the 0–9 distribution
export const MIN_CAT_QUESTIONS = 3; // a category needs this many answers to rank

/**
 * Combines what this device knows with scores saved from any device.
 *   local:  [{ day, answers, crossDevice }]   answers: [[bool, …] per category]
 *   remote: [{ day, score }]                  from Supabase, for signed-in players
 *   specialDays: days whose question count is not 9 (special editions)
 * Returns one entry per day, oldest first: { day, score, total, answers|null }.
 * A saved score wins over the device's own count (same rule as the save flow);
 * answers are kept only when they are real (not rebuilt from a saved score).
 */
export function mergeDays(local, remote = [], specialDays = []) {
  const byDay = new Map();
  for (const { day, answers, crossDevice } of local) {
    const flat = answers.flat();
    byDay.set(day, {
      day,
      score:   flat.filter(Boolean).length,
      total:   flat.length,
      answers: crossDevice ? null : answers,
    });
  }
  for (const { day, score } of remote) {
    const known = byDay.get(day);
    if (known) known.score = score;
    else byDay.set(day, { day, score, total: specialDays.includes(day) ? null : STANDARD_TOTAL, answers: null });
  }
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
}

/** The longest run of consecutive days in a sorted list of days. */
export function longestRun(days) {
  let best = 0, run = 0, prev = null;
  for (const day of days) {
    run = prev && daysBetween(prev, day) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

/**
 * Right/total per category over the days with real answers.
 * `categoriesByDay`: { day: [category name, …] } from the question files.
 * Returns [{ name, right, total, pct }], best first.
 */
export function categoryTotals(days, categoriesByDay) {
  const totals = new Map();
  for (const { day, answers } of days) {
    const names = categoriesByDay[day];
    if (!answers || !names) continue;
    answers.forEach((catAnswers, ci) => {
      const name = names[ci];
      if (!name) return;
      const t = totals.get(name) ?? { name, right: 0, total: 0 };
      t.right += catAnswers.filter(Boolean).length;
      t.total += catAnswers.length;
      totals.set(name, t);
    });
  }
  return [...totals.values()]
    .map(t => ({ ...t, pct: t.total ? t.right / t.total : 0 }))
    .sort((a, b) => b.pct - a.pct || b.total - a.total || a.name.localeCompare(b.name));
}

/**
 * Everything the stats screen shows.
 *   days            from mergeDays()
 *   categoriesByDay { day: [names] }
 *   currentStreak   the header's streak
 *   today           today's day key (its score is highlighted)
 */
export function computeStats({ days, categoriesByDay = {}, currentStreak = 0, today = null }) {
  const standard     = days.filter(d => d.total === STANDARD_TOTAL);
  const distribution = Array(STANDARD_TOTAL + 1).fill(0);
  for (const d of standard) distribution[Math.min(d.score, STANDARD_TOTAL)]++;
  const sum = standard.reduce((s, d) => s + d.score, 0);

  const ranked = categoryTotals(days, categoriesByDay).filter(c => c.total >= MIN_CAT_QUESTIONS);
  const best   = ranked[0] ?? null;
  const worst  = ranked.length > 1 ? ranked[ranked.length - 1] : null;

  const todayEntry = today && standard.find(d => d.day === today);
  return {
    played:       days.length,
    average:      standard.length ? sum / standard.length : null,
    currentStreak,
    bestStreak:   Math.max(currentStreak, longestRun(days.map(d => d.day))),
    distribution,
    todayScore:   todayEntry ? todayEntry.score : null,
    best,
    worst:        worst && best && worst.pct < best.pct ? worst : null,
  };
}
