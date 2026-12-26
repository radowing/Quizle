// The game's in-memory state, plus pure helpers on answers.

import { resolveEditions } from './editions.js';

export const state = {
  todayData:  null,   // { date, categories: [...] } loaded from questions/YYYY-MM-DD.json
  todayKey:   '',     // 'YYYY-MM-DD' the answers belong to
  loadedOn:   '',     // 'YYYY-MM-DD' the quiz was loaded on
  catIndex:   0,      // current category index (0-based)
  qIndex:     0,      // current question index within the category
  answers:    [],     // [[true, false, true], …] — one array per category
  isFinished: false,
  // Dimensions set from today's data
  totalCats:  3,      // number of categories today
  qPerCat:    3,      // questions per category
  totalQ:     9,      // totalCats × qPerCat
  edition:    resolveEditions(''), // active special editions, set when the quiz loads
};

/** Number of correct answers. */
export function countCorrect(answers) {
  return answers.reduce((s, arr) => s + (arr || []).filter(Boolean).length, 0);
}

/** Number of answered questions. */
export function countAnswered(answers) {
  return answers.reduce((s, arr) => s + (arr || []).length, 0);
}

/**
 * Reconstructs an answers array from just the stored total score.
 * Per-question data is not saved in the DB, so correct answers are
 * distributed left-to-right across categories (fills from the front).
 * Example: score=7 with 3 cats × 3 q → [[T,T,T],[T,T,T],[T,F,F]]
 */
export function buildAnswersFromScore(score, cats = 3, qpc = 3) {
  cats = cats || 3;
  qpc  = qpc  || 3;
  let remaining = Math.max(0, Math.min(cats * qpc, score || 0));
  const answers = [];
  for (let ci = 0; ci < cats; ci++) {
    const catCorrect = Math.min(qpc, remaining);
    remaining -= catCorrect;
    answers.push(Array.from({ length: qpc }, (_, qi) => qi < catCorrect));
  }
  return answers;
}
