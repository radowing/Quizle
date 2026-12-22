#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// scripts/validate-questions.js  –  sanity checks for questions/*.json
//
// Usage:
//   node scripts/validate-questions.js                    # strict from tomorrow (Athens)
//   node scripts/validate-questions.js --from 2026-12-23  # strict from a given date
//   node scripts/validate-questions.js --questions-dir DIR # check another folder
//
// Every file must have a valid structure. Files dated on or after --from
// must also follow the generator's rules (see lib/usage.js) against every
// earlier question (earlier days, and earlier in the same day):
//   • no repeated question (normalized text),
//   • no near duplicate (word Jaccard ≥ 0.8),
//   • no correct answer that was already used within the previous 60 days.
// Problems in older files (already played) are only reported as a count.
//
// Exits with code 1 if any error is found.
// ─────────────────────────────────────────────────────────────────

'use strict';

const fs   = require('fs');
const path = require('path');
const {
  addDaysToDateStr,
  getTodayInAppTimezone,
} = require('./lib/questions-store');
const { UsageIndex, correctAnswerOf } = require('./lib/usage');

const DATE_FILE_RE = /^\d{4}-\d{2}-\d{2}\.json$/;

function parseArgs(argv) {
  const args = { from: null, questionsDir: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--from') args.from = argv[++i];
    else if (a === '--questions-dir') args.questionsDir = argv[++i];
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
  const questionsDir = path.resolve(args.questionsDir || path.join(__dirname, '..', 'questions'));

  const files = fs.readdirSync(questionsDir).filter(n => DATE_FILE_RE.test(n)).sort();
  const errors = [];
  const earlier = new UsageIndex(); // every question seen so far, in date order
  const pastProblems = {};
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

    for (const cat of day.categories) {
      for (const q of (cat && cat.questions) || []) {
        if (!q || typeof q.q !== 'string') continue;
        const answer = correctAnswerOf(q);
        const problem = earlier.problemWith(q.q, answer, date);
        if (problem) {
          if (strict) errors.push(`${fileName}: [${cat.name}] ${problem}: "${q.q.slice(0, 70)}"` +
                                  (problem === 'repeated answer' ? ` (answer "${answer}")` : ''));
          else pastProblems[problem] = (pastProblems[problem] || 0) + 1;
        }
        earlier.add(q.q, answer, date);
      }
    }
  }

  console.log(`Checked ${files.length} file(s); ${strictFiles} dated ${strictFrom} or later checked for repeats.`);
  const past = Object.entries(pastProblems).map(([k, n]) => `${n} ${k}`).join(', ');
  if (past) console.log(`Note: in files before ${strictFrom} (already played, not an error): ${past}.`);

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
