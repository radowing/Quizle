'use strict';

const fs   = require('fs');
const path = require('path');

// Date helpers are shared with the app (js/dates.js is an ES module; Node
// 20.19+ / 22.12+ can require it).
const { APP_TIMEZONE, addDaysToDateStr, getTodayKey } = require('../../js/dates.js');

const DATE_FILE_RE = /^\d{4}-\d{2}-\d{2}\.json$/;

/**
 * Returns today's "YYYY-MM-DD" in the app's timezone (Europe/Athens),
 * the same "today" the frontend uses.
 */
const getTodayInAppTimezone = (now = new Date()) => getTodayKey(now);

/**
 * Canonical form of a question used for duplicate detection.
 * Case, accents, punctuation, quotes and repeated whitespace are ignored, so
 * "What is the fastest  land animal?" and "what is the fastest land animal"
 * compare equal.
 */
function normalizeQuestionText(text) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')   // strip diacritics
    .toLowerCase()
    .replace(/&[a-z]+;|&#\d+;/g, ' ')  // stray HTML entities
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Reads all daily quiz files ("YYYY-MM-DD.json") in questionsDir sorted by date.
 */
function loadDailyQuizFiles(questionsDir) {
  if (!fs.existsSync(questionsDir)) return [];
  const files = fs.readdirSync(questionsDir)
    .filter(name => DATE_FILE_RE.test(name))
    .sort();
  return files.map(name =>
    JSON.parse(fs.readFileSync(path.join(questionsDir, name), 'utf-8'))
  );
}

/**
 * Builds a Set of normalized question texts across an array of day objects.
 */
function buildUsedQuestionsSet(days) {
  const used = new Set();
  for (const day of days || []) {
    for (const cat of day.categories || []) {
      for (const q of cat.questions || []) {
        if (q.q) used.add(normalizeQuestionText(q.q));
      }
    }
  }
  return used;
}

/**
 * Writes a single day quiz file to questions/YYYY-MM-DD.json.
 */
function writeDailyQuizFile(questionsDir, dayObj) {
  fs.mkdirSync(questionsDir, { recursive: true });
  const filePath = path.join(questionsDir, `${dayObj.date}.json`);
  fs.writeFileSync(filePath, JSON.stringify(dayObj, null, 4), 'utf-8');
  return filePath;
}

module.exports = {
  APP_TIMEZONE,
  addDaysToDateStr,
  getTodayInAppTimezone,
  normalizeQuestionText,
  loadDailyQuizFiles,
  buildUsedQuestionsSet,
  writeDailyQuizFile,
};
