'use strict';

const fs   = require('fs');
const path = require('path');

const DATE_FILE_RE = /^\d{4}-\d{2}-\d{2}\.json$/;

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
 * Builds a lowercase Set of all question texts across an array of day objects.
 */
function buildUsedQuestionsSet(days) {
  const used = new Set();
  for (const day of days || []) {
    for (const cat of day.categories || []) {
      for (const q of cat.questions || []) {
        if (q.q) used.add(q.q.trim().toLowerCase());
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
  addDaysToDateStr,
  loadDailyQuizFiles,
  buildUsedQuestionsSet,
  writeDailyQuizFile,
};

