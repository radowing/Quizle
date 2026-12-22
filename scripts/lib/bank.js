'use strict';

// Reading and writing the local question banks, one file per source:
//   bank/opentdb.json         Open Trivia Database (scripts/build-bank.js)
//   bank/the-trivia-api.json  The Trivia API (scripts/build-bank-tta.js)
//
// File layout (one question per line, so diffs stay small):
//   {
//     "source": "...", "license": "...", "updatedAt": "YYYY-MM-DD",
//     "categories": { "9": "General Knowledge", ... },   // source category → name
//     "questions": [
//       {"id":"…","category":9,"difficulty":"easy","q":"…","correct":"…","incorrect":["…","…","…"]},
//       ...
//     ]
//   }
// The Trivia API's questions also keep its own id and tags:
//       {"id":"…","ttaId":"…","category":"science","tags":["…"],"difficulty":"easy",…}
// Every question's "id" is the hash of its normalized text, whatever the source.

const fs     = require('fs');
const path   = require('path');
const crypto = require('crypto');
const { normalizeQuestionText } = require('./questions-store');

const BANK_DIR     = path.join(__dirname, '..', '..', 'bank');
const DIFFICULTIES = ['easy', 'medium', 'hard'];

// The sources, in the order the generator reads them.
const SOURCES = {
  opentdb: {
    file: path.join(BANK_DIR, 'opentdb.json'),
    source: 'Open Trivia Database (https://opentdb.com)',
    license: 'CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)',
    build: 'scripts/build-bank.js',
  },
  tta: {
    file: path.join(BANK_DIR, 'the-trivia-api.json'),
    source: 'The Trivia API (https://the-trivia-api.com)',
    license: 'CC BY-NC 4.0 (https://creativecommons.org/licenses/by-nc/4.0/)',
    build: 'scripts/build-bank-tta.js',
  },
};
const BANK_PATH = SOURCES.opentdb.file;

/** Stable id of a question: hash of its normalized text. */
function questionId(text) {
  return crypto.createHash('sha1').update(normalizeQuestionText(text)).digest('hex').slice(0, 12);
}

const clean = s => String(s == null ? '' : s).trim();

/**
 * Turns a decoded OpenTDB result into a bank question, or null when it can't
 * be used (missing text, not exactly 4 distinct options, unknown difficulty).
 */
function makeBankQuestion({ category, difficulty, q, correct, incorrect }) {
  const text = clean(q);
  const answer = clean(correct);
  const wrong = (incorrect || []).map(clean);
  if (!text || !normalizeQuestionText(text) || !answer || wrong.length !== 3 || wrong.some(w => !w)) return null;
  if (new Set([answer, ...wrong].map(o => o.toLowerCase())).size !== 4) return null;
  if (!DIFFICULTIES.includes(difficulty)) return null;
  if (!Number.isInteger(category)) return null;
  return { id: questionId(text), category, difficulty, q: text, correct: answer, incorrect: wrong };
}

/**
 * Turns a question from The Trivia API (v2 JSON) into a bank question, or
 * null when it can't be used (not text multiple choice, missing text, not
 * exactly 4 distinct options, unknown difficulty).
 */
function makeTtaBankQuestion(r) {
  if (!r || r.type !== 'text_choice' || typeof r.category !== 'string' || !r.id) return null;
  const q = makeBankQuestion({
    category: 0,
    difficulty: r.difficulty,
    q: r.question && r.question.text,
    correct: r.correctAnswer,
    incorrect: r.incorrectAnswers,
  });
  if (!q) return null;
  const tags = [...new Set((r.tags || []).map(clean).filter(Boolean))].sort();
  return { id: q.id, ttaId: String(r.id), category: r.category, tags, difficulty: q.difficulty, q: q.q, correct: q.correct, incorrect: q.incorrect };
}

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const compareQuestions = (a, b) =>
  (typeof a.category === 'number' && typeof b.category === 'number'
    ? a.category - b.category
    : cmp(String(a.category), String(b.category))) || cmp(a.id, b.id);

function sameQuestions(a, b) {
  if (a.length !== b.length) return false;
  const sa = [...a].sort(compareQuestions);
  const sb = [...b].sort(compareQuestions);
  return sa.every((q, i) => JSON.stringify(q) === JSON.stringify(sb[i]));
}

function loadBank({ optional = false, file = BANK_PATH } = {}) {
  if (!fs.existsSync(file)) {
    if (optional) return null;
    throw new Error(`Question bank not found at ${file}. Run scripts/build-bank.js (in the GitHub Action).`);
  }
  const bank = JSON.parse(fs.readFileSync(file, 'utf-8'));
  if (!bank || !Array.isArray(bank.questions) || !bank.categories) throw new Error(`${file} is not a valid bank`);
  return bank;
}

/**
 * Every bank that exists, as one list of questions, each tagged with its
 * `source` ("opentdb", "tta"). The OpenTDB bank is required; the others are
 * optional, so the generator still works before they are first built.
 * `files` overrides the path of a source (tests, --bank).
 * Returns { questions, banks: { opentdb: bank, tta: bank|null } }.
 */
function loadBanks(files = {}) {
  const banks = {};
  const questions = [];
  for (const [id, meta] of Object.entries(SOURCES)) {
    const bank = loadBank({ optional: id !== 'opentdb', file: files[id] || meta.file });
    banks[id] = bank;
    if (bank) for (const q of bank.questions) questions.push({ ...q, source: id });
  }
  return { questions, banks };
}

/**
 * Writes a bank. The Trivia API's bank also keeps `apiCounts` (the API's
 * count per category/difficulty when it was last finished) and `skipped`
 * (questions the bank can't use, as { ttaId, category, difficulty }), so
 * later runs know what they have already seen.
 */
function writeBank({ categories, questions, skipped, apiCounts }, file = BANK_PATH, sourceId = 'opentdb') {
  const sorted = [...questions].sort(compareQuestions);
  const header = {
    source: SOURCES[sourceId].source,
    license: SOURCES[sourceId].license,
    updatedAt: new Date().toISOString().slice(0, 10),
    categories,
    ...(apiCounts ? { apiCounts: Object.fromEntries(Object.entries(apiCounts).sort()) } : {}),
    ...(skipped ? { skipped: [...skipped].sort((a, b) => cmp(a.ttaId, b.ttaId)) } : {}),
  };
  const head = JSON.stringify(header, null, 2).replace(/\n}$/, '');
  const body = sorted.map(q => '    ' + JSON.stringify(q)).join(',\n');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${head},\n  "questions": [\n${body}\n  ]\n}\n`, 'utf-8');
  return file;
}

module.exports = {
  BANK_PATH,
  SOURCES,
  DIFFICULTIES,
  questionId,
  makeBankQuestion,
  makeTtaBankQuestion,
  sameQuestions,
  loadBank,
  loadBanks,
  writeBank,
};
