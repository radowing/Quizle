#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// scripts/inventory.js  –  how long the question bank will last
//
// Usage:
//   node scripts/inventory.js                    # print the inventory
//   node scripts/inventory.js --summary FILE     # also append it as Markdown (job summary)
//   node scripts/inventory.js --check            # exit 1 if stock is too low (see below)
//   node scripts/inventory.js --all              # also list source categories not in use
//
// For every active Quizle category: unused questions in the banks, from
// every source (not used before and not a near duplicate of a used
// question), split by difficulty, with how many come from The Trivia API,
// and the weeks they last if categories are picked evenly
// (7 days × 3 categories × 3 questions = 63 questions a week, shared by all
// active categories).
//
// --check fails when fewer than MIN_READY_DAYS upcoming days (from tomorrow,
// Europe/Athens) are ready, or an active category has less than
// MIN_WEEKS_LEFT weeks left (unless it is meant to run out: `lastRun` in
// lib/categories.js).
// ─────────────────────────────────────────────────────────────────

'use strict';

const fs   = require('fs');
const path = require('path');
const {
  addDaysToDateStr,
  getTodayInAppTimezone,
  loadDailyQuizFiles,
} = require('./lib/questions-store');
const { loadBanks, DIFFICULTIES } = require('./lib/bank');
const { UsageIndex } = require('./lib/usage');
const {
  CATEGORIES,
  ACTIVE_CATEGORIES,
  CATEGORIES_PER_DAY,
  QUESTIONS_PER_CAT,
  TTA_RULES,
  categoryOf,
} = require('./lib/categories');

const MIN_READY_DAYS = 21; // the weekly run keeps 28 ready
const MIN_WEEKS_LEFT = 4;

function parseArgs(argv) {
  const args = { check: false, all: false, summary: null, questionsDir: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check') args.check = true;
    else if (a === '--all') args.all = true;
    else if (a === '--summary') args.summary = argv[++i];
    else if (a === '--questions-dir') args.questionsDir = argv[++i];
    else throw new Error(`Unknown argument: ${a}`);
  }
  return args;
}

const zero = () => ({ easy: 0, medium: 0, hard: 0 });

// Counts unused questions: per Quizle category (and how many of them come
// from The Trivia API), per OpenTDB id, and per TTA category for the TTA
// questions no Quizle category takes.
function countUnused(questions, index) {
  const byCategory = {};  // Quizle name → { easy, medium, hard }
  const ttaByCategory = {}; // Quizle name → { easy, medium, hard } from TTA
  const byOpentdbId = {}; // OpenTDB id → { easy, medium, hard }
  const ttaUnmapped = {}; // TTA category → { easy, medium, hard }
  for (const q of questions) {
    if (index.hasExact(q.q) || index.nearDuplicateOf(q.q)) continue;
    const name = categoryOf(q);
    if (q.source === 'opentdb') (byOpentdbId[q.category] ||= zero())[q.difficulty]++;
    if (name) {
      (byCategory[name] ||= zero())[q.difficulty]++;
      if (q.source === 'tta') (ttaByCategory[name] ||= zero())[q.difficulty]++;
    } else if (q.source === 'tta') {
      (ttaUnmapped[q.category] ||= zero())[q.difficulty]++;
    }
  }
  return { byCategory, ttaByCategory, byOpentdbId, ttaUnmapped };
}

const usableIn = (cat, counts) => cat.difficulties.reduce((n, d) => n + ((counts || {})[d] || 0), 0);

// Upcoming days ready in a row from `from`.
function readyDays(days, from) {
  const dates = new Set(days.map(d => d.date));
  let n = 0;
  while (dates.has(addDaysToDateStr(from, n))) n++;
  return n;
}

function table(headers, rows, align) {
  const md = [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map((_, i) => (align[i] === 'r' ? '---:' : '---')).join(' | ')} |`,
    ...rows.map(r => `| ${r.join(' | ')} |`),
  ].join('\n');
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map(r => String(r[i]).length)));
  const line = r => r.map((c, i) => (align[i] === 'r' ? String(c).padStart(widths[i]) : String(c).padEnd(widths[i]))).join('  ');
  const text = [line(headers), widths.map(w => '─'.repeat(w)).join('  '), ...rows.map(line)].join('\n');
  return { md, text };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const questionsDir = path.resolve(args.questionsDir || path.join(__dirname, '..', 'questions'));
  const { questions, banks } = loadBanks();
  const days = loadDailyQuizFiles(questionsDir);
  const index = UsageIndex.fromDays(days);
  const unused = countUnused(questions, index);
  const ttaTargets = new Set(TTA_RULES.map(r => r.to).filter(Boolean));

  const tomorrow = addDaysToDateStr(getTodayInAppTimezone(), 1);
  const ready = readyDays(days, tomorrow);
  const lastDay = days.length ? days[days.length - 1].date : '—';
  const perWeek = (7 * CATEGORIES_PER_DAY * QUESTIONS_PER_CAT) / ACTIVE_CATEGORIES.length;

  const problems = [];
  if (ready < MIN_READY_DAYS) problems.push(`only ${ready} upcoming day(s) ready from ${tomorrow} (need ${MIN_READY_DAYS})`);

  const rows = [];
  let totalLeft = 0;
  for (const cat of CATEGORIES) {
    // Retired categories: what their OpenTDB ids still hold, for reference
    const sum = zero();
    if (cat.retired) for (const id of cat.sources) for (const d of DIFFICULTIES) sum[d] += (unused.byOpentdbId[id] || {})[d] || 0;
    else Object.assign(sum, unused.byCategory[cat.name] || {});
    const left = usableIn(cat, sum);
    const fromTta = cat.retired ? 0 : usableIn(cat, unused.ttaByCategory[cat.name]);
    const cell = d => (cat.difficulties.includes(d) ? String(sum[d]) : `(${sum[d]})`);
    const sources = [cat.sources.join(', '), !cat.retired && ttaTargets.has(cat.name) ? 'TTA' : ''].filter(Boolean).join(' + ');
    let weeks = '—';
    let status = 'retired';
    if (!cat.retired) {
      totalLeft += left;
      const w = left / perWeek;
      weeks = w.toFixed(1);
      const low = w < MIN_WEEKS_LEFT && !cat.lastRun;
      status = cat.lastRun ? 'running out' : low ? '⚠️ low' : 'ok';
      if (low) problems.push(`${cat.name} has ${weeks} week(s) left (need ${MIN_WEEKS_LEFT})`);
    }
    rows.push([`${cat.emoji} ${cat.name}`, sources, cell('easy'), cell('medium'), cell('hard'), left, fromTta, weeks, status]);
  }
  const main = table(
    ['Category', 'Sources', 'Easy', 'Medium', 'Hard', 'Usable', 'From TTA', 'Weeks left', 'Status'],
    rows, ['l', 'l', 'r', 'r', 'r', 'r', 'r', 'r', 'l'],
  );

  let extra = null;
  if (args.all) {
    const mapped = new Set(CATEGORIES.flatMap(c => c.sources));
    const row = (id, name, c = zero()) => [id, name, c.easy, c.medium, c.hard, c.easy + c.medium + c.hard];
    const extraRows = [
      ...Object.entries(banks.opentdb.categories)
        .filter(([id]) => !mapped.has(Number(id)))
        .map(([id, name]) => row(id, `OpenTDB: ${name}`, unused.byOpentdbId[id])),
      ...Object.entries(unused.ttaUnmapped).map(([id, c]) => row(id, `The Trivia API: ${(banks.tta?.categories || {})[id] || id}`, c)),
    ];
    extra = table(['Id', 'Source category (not in use)', 'Easy', 'Medium', 'Hard', 'Total'],
                  extraRows, ['l', 'l', 'r', 'r', 'r', 'r']);
  }

  const facts = [
    'Banks: ' + Object.entries(banks).map(([id, b]) => (b ? `${id} ${b.questions.length} questions (updated ${b.updatedAt})` : `${id} not built yet`)).join(', ') +
      `; ${index.texts.size} distinct questions already used.`,
    `Days ready from ${tomorrow}: ${ready} (last file ${lastDay}).`,
    `Usable questions left in active categories: ${totalLeft}, about ${Math.floor(totalLeft / (CATEGORIES_PER_DAY * QUESTIONS_PER_CAT))} days.`,
    `Weeks left assume ${ACTIVE_CATEGORIES.length} active categories picked evenly (${perWeek.toFixed(1)} questions per category per week). ` +
    'Numbers in brackets are difficulties the category does not use.',
  ];

  console.log('📦  Question inventory\n');
  facts.forEach(f => console.log(f));
  console.log(`\n${main.text}`);
  if (extra) console.log(`\n${extra.text}`);
  if (problems.length) {
    console.log('\n⚠️  Problems:');
    problems.forEach(p => console.log(`  - ${p}`));
  }

  if (args.summary) {
    const md = [
      '## 📦 Question inventory', '',
      ...facts.map(f => `- ${f}`), '',
      main.md, '',
      ...(extra ? [extra.md, ''] : []),
      ...(problems.length ? ['### ⚠️ Problems', '', ...problems.map(p => `- ${p}`), ''] : ['✅ Stock is fine.', '']),
    ].join('\n');
    fs.appendFileSync(args.summary, md + '\n', 'utf-8');
  }

  if (args.check && problems.length) process.exitCode = 1;
}

try {
  main();
} catch (err) {
  console.error(`Fatal: ${err.message}`);
  process.exit(1);
}
