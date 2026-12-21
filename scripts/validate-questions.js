#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// scripts/validate-questions.js  –  sanity checks for questions/*.json
//
// Usage:
//   node scripts/validate-questions.js                    # strict from tomorrow (Athens)
//   node scripts/validate-questions.js --from 2026-12-23  # strict from a given date
//
// Every file must have a valid structure. Files dated on or after --from
// must also be free of repeated questions: no question may appear twice in
// the same day or match any question of an earlier day. Repeats in older
// files (already played) are only reported as a count.
//
// Exits with code 1 if any error is found.
// ─────────────────────────────────────────────────────────────────

'use strict';

const fs   = require('fs');
const path = require('path');
const {
  addDaysToDateStr,
  getTodayInAppTimezone,
  normalizeQuestionText,
} = require('./lib/questions-store');

const DATE_FILE_RE = /^\d{4}-\d{2}-\d{2}\.json$/;

function parseArgs(argv) {
  const args = { from: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--from') args.from = argv[++i];
    else if (a.startsWith('--from=')) args.from = a.slice('--from='.length);
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (args.from && !/^\d{4}-\d{2}-\d{2}$/.test(args.from))
    throw new Error(`--from must be YYYY-MM-DD, got "${args.from}"`);
  return args;
}

function validateStructure(fileName, day) {
  const errors = [];
  const expectedDate = fileName.replace(/\.json$/, '');
  if (day.date !== expectedDate)
    errors.push(`"date" is "${day.date}" but the file name says ${expectedDate}`);
  if (!Array.isArray(day.categories) || day.categories.length === 0) {
    errors.push('"categories" must be a non-empty array');
    return errors;
  }
  day.categories.forEach((cat, ci) => {
    const where = `category ${ci + 1} (${cat && cat.name})`;
    if (!cat || typeof cat.name !== 'string' || !cat.name.trim()) errors.push(`${where}: missing "name"`);
    if (!cat || typeof cat.emoji !== 'string' || !cat.emoji) errors.push(`${where}: missing "emoji"`);
    if (!cat || !Array.isArray(cat.questions) || cat.questions.length === 0) {
      errors.push(`${where}: "questions" must be a non-empty array`);
      return;
    }
    cat.questions.forEach((q, qi) => {
      const qWhere = `${where}, question ${qi + 1}`;
      if (!q || typeof q.q !== 'string' || !q.q.trim()) errors.push(`${qWhere}: missing "q"`);
      if (!Array.isArray(q.options) || q.options.length !== 4) {
        errors.push(`${qWhere}: "options" must have exactly 4 entries`);
        return;
      }
      if (q.options.some(o => typeof o !== 'string' || !o.trim()))
        errors.push(`${qWhere}: every option must be a non-empty string`);
      if (new Set(q.options.map(o => String(o).trim().toLowerCase())).size !== q.options.length)
        errors.push(`${qWhere}: options are not unique`);
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length)
        errors.push(`${qWhere}: "answer" must be an index into "options"`);
    });
  });
  return errors;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const strictFrom = args.from || addDaysToDateStr(getTodayInAppTimezone(), 1);
  const questionsDir = path.join(__dirname, '..', 'questions');

  const files = fs.readdirSync(questionsDir).filter(n => DATE_FILE_RE.test(n)).sort();
  const errors = [];
  const seen = new Map(); // normalized question → first date it appeared
  let pastRepeats = 0;
  let strictFiles = 0;

  for (const fileName of files) {
    const date = fileName.replace(/\.json$/, '');
    let day;
    try {
      day = JSON.parse(fs.readFileSync(path.join(questionsDir, fileName), 'utf-8'));
    } catch (err) {
      errors.push(`${fileName}: invalid JSON (${err.message})`);
      continue;
    }

    for (const e of validateStructure(fileName, day)) errors.push(`${fileName}: ${e}`);
    if (!Array.isArray(day.categories)) continue;

    const strict = date >= strictFrom;
    if (strict) strictFiles++;
    const sameDay = new Set();

    for (const cat of day.categories) {
      for (const q of (cat && cat.questions) || []) {
        if (!q || typeof q.q !== 'string') continue;
        const key = normalizeQuestionText(q.q);
        let problem = null;
        if (sameDay.has(key)) problem = 'appears twice on the same day';
        else if (seen.has(key)) problem = `already used on ${seen.get(key)}`;

        if (problem) {
          if (strict) errors.push(`${fileName}: [${cat.name}] "${q.q.slice(0, 70)}" ${problem}`);
          else pastRepeats++;
        }
        sameDay.add(key);
        if (!seen.has(key)) seen.set(key, date);
      }
    }
  }

  console.log(`Checked ${files.length} file(s); ${strictFiles} dated ${strictFrom} or later checked for repeats.`);
  if (pastRepeats) console.log(`Note: ${pastRepeats} repeated question(s) in files before ${strictFrom} (already played, not an error).`);

  if (errors.length) {
    console.error(`\n❌  ${errors.length} error(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log('✅  All checks passed.');
}

try {
  main();
} catch (err) {
  console.error(`Fatal: ${err.message}`);
  process.exit(1);
}
