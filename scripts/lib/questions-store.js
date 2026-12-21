'use strict';

const fs   = require('fs');
const path = require('path');

const DATE_FILE_RE = /^\d{4}-\d{2}-\d{2}\.json$/;
const APP_TIMEZONE = 'Europe/Athens';

/**
 * Adds a signed integer number of days to a "YYYY-MM-DD" string in UTC.
 */
function addDaysToDateStr(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/**
 * Returns today's "YYYY-MM-DD" in the app's timezone (Europe/Athens),
 * the same "today" the frontend uses.
 */
function getTodayInAppTimezone(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const get = type => parts.find(p => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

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
