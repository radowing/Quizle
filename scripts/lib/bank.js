'use strict';

// Reading and writing the local question bank (bank/opentdb.json).
//
// File layout (one question per line, so diffs stay small):
//   {
//     "source": "...", "license": "...", "updatedAt": "YYYY-MM-DD",
//     "categories": { "9": "General Knowledge", ... },   // OpenTDB id → name
//     "questions": [
//       {"id":"…","category":9,"difficulty":"easy","q":"…","correct":"…","incorrect":["…","…","…"]},
//       ...
//     ]
//   }

const fs     = require('fs');
const path   = require('path');
const crypto = require('crypto');
const { normalizeQuestionText } = require('./questions-store');

const BANK_PATH = path.join(__dirname, '..', '..', 'bank', 'opentdb.json');
const DIFFICULTIES = ['easy', 'medium', 'hard'];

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

const compareQuestions = (a, b) => a.category - b.category || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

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

function writeBank({ categories, questions }, file = BANK_PATH) {
  const sorted = [...questions].sort(compareQuestions);
  const header = {
    source: 'Open Trivia Database (https://opentdb.com)',
    license: 'CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)',
    updatedAt: new Date().toISOString().slice(0, 10),
    categories,
  };
  const head = JSON.stringify(header, null, 2).replace(/\n}$/, '');
  const body = sorted.map(q => '    ' + JSON.stringify(q)).join(',\n');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${head},\n  "questions": [\n${body}\n  ]\n}\n`, 'utf-8');
  return file;
}

module.exports = {
  BANK_PATH,
  DIFFICULTIES,
  questionId,
  makeBankQuestion,
  sameQuestions,
  loadBank,
  writeBank,
};
