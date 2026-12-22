#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// scripts/inventory.js  –  how long the question bank will last
//
// Usage:
//   node scripts/inventory.js                    # print the inventory
//   node scripts/inventory.js --summary FILE     # also append it as Markdown (job summary)
//   node scripts/inventory.js --check            # exit 1 if stock is too low (see below)
//   node scripts/inventory.js --all              # also list OpenTDB categories not in use
//
// For every active Quizle category: unused questions in the bank (not used
// before and not a near duplicate of a used question), split by difficulty,
// and the weeks they last if categories are picked evenly
// (7 days × 3 categories × 3 questions = 63 questions a week, shared by all
// active categories).
//
// --check fails when fewer than MIN_READY_DAYS upcoming days (from tomorrow,
// Europe/Athens) are ready, or an active category has less than
// MIN_WEEKS_LEFT weeks left.
// ─────────────────────────────────────────────────────────────────

'use strict';

const fs   = require('fs');
const path = require('path');
const {
  addDaysToDateStr,
  getTodayInAppTimezone,
  loadDailyQuizFiles,
} = require('./lib/questions-store');
const { loadBank, DIFFICULTIES } = require('./lib/bank');
const { UsageIndex } = require('./lib/usage');
const {
  CATEGORIES,
  ACTIVE_CATEGORIES,
  CATEGORIES_PER_DAY,
  QUESTIONS_PER_CAT,
} = require('./lib/categories');

const MIN_READY_DAYS = 7;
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

// Counts unused questions per OpenTDB category and difficulty.
function unusedByCategory(bank, index) {
  const counts = {}; // category id → { easy, medium, hard }
  for (const q of bank.questions) {
    if (index.hasExact(q.q) || index.nearDuplicateOf(q.q)) continue;
    const c = counts[q.category] || (counts[q.category] = { easy: 0, medium: 0, hard: 0 });
    c[q.difficulty]++;
  }
  return counts;
}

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
  const bank = loadBank();
  const days = loadDailyQuizFiles(questionsDir);
  const index = UsageIndex.fromDays(days);
  const unused = unusedByCategory(bank, index);

  const tomorrow = addDaysToDateStr(getTodayInAppTimezone(), 1);
  const ready = readyDays(days, tomorrow);
  const lastDay = days.length ? days[days.length - 1].date : '—';
  const perWeek = (7 * CATEGORIES_PER_DAY * QUESTIONS_PER_CAT) / ACTIVE_CATEGORIES.length;

  const problems = [];
  if (ready < MIN_READY_DAYS) problems.push(`only ${ready} upcoming day(s) ready from ${tomorrow} (need ${MIN_READY_DAYS})`);

  const rows = [];
  let totalLeft = 0;
  for (const cat of CATEGORIES) {
    const sum = { easy: 0, medium: 0, hard: 0 };
    for (const id of cat.sources) for (const d of DIFFICULTIES) sum[d] += (unused[id] || {})[d] || 0;
    const left = cat.difficulties.reduce((n, d) => n + sum[d], 0);
    const cell = d => (cat.difficulties.includes(d) ? String(sum[d]) : `(${sum[d]})`);
    let weeks = '—';
    let status = 'retired';
    if (!cat.retired) {
      totalLeft += left;
      const w = left / perWeek;
      weeks = w.toFixed(1);
      status = w < MIN_WEEKS_LEFT ? '⚠️ low' : 'ok';
      if (w < MIN_WEEKS_LEFT) problems.push(`${cat.name} has ${weeks} week(s) left (need ${MIN_WEEKS_LEFT})`);
    }
    rows.push([`${cat.emoji} ${cat.name}`, cat.sources.join(', '), cell('easy'), cell('medium'), cell('hard'), left, weeks, status]);
  }
  const main = table(
    ['Category', 'OpenTDB ids', 'Easy', 'Medium', 'Hard', 'Usable', 'Weeks left', 'Status'],
    rows, ['l', 'l', 'r', 'r', 'r', 'r', 'r', 'l'],
  );

  let extra = null;
  if (args.all) {
    const mapped = new Set(CATEGORIES.flatMap(c => c.sources));
    const extraRows = Object.entries(bank.categories)
      .filter(([id]) => !mapped.has(Number(id)))
      .map(([id, name]) => {
        const c = unused[id] || { easy: 0, medium: 0, hard: 0 };
        return [id, name, c.easy, c.medium, c.hard, c.easy + c.medium + c.hard];
      });
    extra = table(['Id', 'OpenTDB category (not in use)', 'Easy', 'Medium', 'Hard', 'Total'],
                  extraRows, ['r', 'l', 'r', 'r', 'r', 'r']);
  }

  const facts = [
    `Bank: ${bank.questions.length} questions (updated ${bank.updatedAt}); ${index.texts.size} distinct questions already used.`,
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
