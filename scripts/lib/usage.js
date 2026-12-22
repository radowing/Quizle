'use strict';

// Tracks which questions and answers have been used on which days, and
// answers "may this question go on this date?":
//   • exact repeat     – same normalized text as any used question
//   • near duplicate   – word Jaccard similarity ≥ NEAR_DUPLICATE_THRESHOLD
//                        with any used question
//   • repeated answer  – same correct answer as a question used within
//                        ANSWER_REPEAT_DAYS days (before or after) of the date.
//                        Small numbers ("3", "$5", "70%") are exempt: they
//                        answer many unrelated "how many" questions. Years
//                        (four digits) still count.

const { normalizeQuestionText } = require('./questions-store');

const NEAR_DUPLICATE_THRESHOLD = 0.8;
const ANSWER_REPEAT_DAYS       = 60;

const DAY_MS = 86_400_000;
const dayNumber = dateStr => Math.round(Date.parse(`${dateStr}T00:00:00Z`) / DAY_MS);

function wordSet(text) {
  const norm = normalizeQuestionText(text);
  return new Set(norm ? norm.split(' ') : []);
}

function jaccard(a, b) {
  let inter = 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const w of small) if (large.has(w)) inter++;
  const union = a.size + b.size - inter;
  return union ? inter / union : 0;
}

const normalizeAnswer = text => normalizeQuestionText(text);
const isExemptAnswer  = norm => /^\d{1,3}$/.test(norm);

class UsageIndex {
  constructor({ threshold = NEAR_DUPLICATE_THRESHOLD, answerDays = ANSWER_REPEAT_DAYS } = {}) {
    this.threshold  = threshold;
    this.answerDays = answerDays;
    this.texts   = new Map(); // normalized text → number of uses
    this.bySize  = new Map(); // word count → array of entries { key, words }
    this.answers = new Map(); // normalized answer → array of day numbers
  }

  /** Builds an index of every question in an array of day objects. */
  static fromDays(days, options) {
    const index = new UsageIndex(options);
    for (const day of days || []) {
      for (const cat of day.categories || []) {
        for (const q of cat.questions || []) index.add(q.q, correctAnswerOf(q), day.date);
      }
    }
    return index;
  }

  add(text, answer, date) {
    const key = normalizeQuestionText(text);
    this.texts.set(key, (this.texts.get(key) || 0) + 1);
    const words = wordSet(text);
    if (!this.bySize.has(words.size)) this.bySize.set(words.size, []);
    this.bySize.get(words.size).push({ key, words });
    if (answer != null && date) {
      const a = normalizeAnswer(answer);
      if (isExemptAnswer(a)) return;
      if (!this.answers.has(a)) this.answers.set(a, []);
      this.answers.get(a).push(dayNumber(date));
    }
  }

  remove(text, answer, date) {
    const key = normalizeQuestionText(text);
    const n = this.texts.get(key) || 0;
    if (n <= 1) this.texts.delete(key); else this.texts.set(key, n - 1);
    const words = wordSet(text);
    const bucket = this.bySize.get(words.size) || [];
    const i = bucket.findIndex(e => e.key === key);
    if (i >= 0) bucket.splice(i, 1);
    if (answer != null && date) {
      const list = this.answers.get(normalizeAnswer(answer)) || [];
      const j = list.indexOf(dayNumber(date));
      if (j >= 0) list.splice(j, 1);
    }
  }

  hasExact(text) {
    return this.texts.has(normalizeQuestionText(text));
  }

  /** Returns the normalized text of a near-duplicate, or null. */
  nearDuplicateOf(text) {
    const words = wordSet(text);
    const n = words.size;
    if (!n) return null;
    // Jaccard ≥ t is impossible when the sizes differ by more than that ratio.
    const min = Math.ceil(n * this.threshold);
    const max = Math.floor(n / this.threshold);
    for (let size = min; size <= max; size++) {
      for (const e of this.bySize.get(size) || []) {
        if (jaccard(words, e.words) >= this.threshold) return e.key;
      }
    }
    return null;
  }

  /** True when the same answer was used within answerDays of `date`. */
  answerUsedNear(answer, date) {
    const a = normalizeAnswer(answer);
    if (isExemptAnswer(a)) return false;
    const list = this.answers.get(a);
    if (!list || !list.length) return false;
    const d = dayNumber(date);
    return list.some(x => Math.abs(x - d) <= this.answerDays);
  }

  /** Why a question can't go on `date`, or null if it can. */
  problemWith(text, answer, date) {
    if (this.hasExact(text)) return 'repeat';
    if (this.nearDuplicateOf(text)) return 'near-duplicate';
    if (date && answer != null && this.answerUsedNear(answer, date)) return 'repeated answer';
    return null;
  }
}

function correctAnswerOf(q) {
  return q && Array.isArray(q.options) && Number.isInteger(q.answer) ? q.options[q.answer] : null;
}

module.exports = {
  NEAR_DUPLICATE_THRESHOLD,
  ANSWER_REPEAT_DAYS,
  UsageIndex,
  wordSet,
  jaccard,
  normalizeAnswer,
  correctAnswerOf,
  dayNumber,
};
