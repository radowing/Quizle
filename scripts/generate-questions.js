#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// scripts/generate-questions.js  –  Quizle question generator
// Source: the local question banks (bank/opentdb.json from the Open Trivia
// Database, scripts/build-bank.js; bank/the-trivia-api.json from The Trivia
// API, scripts/build-bank-tta.js). No network access needed. The rules below
// hold across both sources.
//
// Usage:
//   node scripts/generate-questions.js                        # top up to 28 days ahead (default)
//   node scripts/generate-questions.js --ready 14             # top up to 14 days ahead
//   node scripts/generate-questions.js --days 7               # append 7 new days, whatever is there
//   node scripts/generate-questions.js --repair-from tomorrow # fix problems in upcoming days
//   node scripts/generate-questions.js --repair-from 2026-12-23 --ready 28
//   node scripts/generate-questions.js --questions-dir /tmp/q # work on another folder
//   node scripts/generate-questions.js --bank F --tta-bank G  # other bank files
//
// A question is only ever written if (see lib/usage.js):
//   • it was never used before (normalized text, ignoring case/punctuation),
//   • it is not a near duplicate of a used question (word Jaccard ≥ 0.8),
//   • its correct answer was not used within 60 days of that date.
// Categories are picked from lib/categories.js; a category that can't supply
// enough questions is skipped for the rest of the run, never filled with a
// repeat. Easy and medium questions are preferred over hard ones.
//
// --repair-from rewrites only files dated on/after the given date
// ("tomorrow" = tomorrow in Europe/Athens). Questions that break a rule
// against an earlier question are replaced from the same category when
// possible, otherwise the whole category is swapped for another one.
//
// Exit code is 1 if fewer days than requested could be written or a repair
// could not be completed; whatever was written successfully stays on disk.
// ─────────────────────────────────────────────────────────────────

'use strict';

const path = require('path');
const {
  addDaysToDateStr,
  daysBetween,
  getTodayInAppTimezone,
  loadDailyQuizFiles,
  writeDailyQuizFile,
} = require('./lib/questions-store');
const { loadBanks } = require('./lib/bank');
const { UsageIndex, correctAnswerOf } = require('./lib/usage');
const {
  CATEGORIES,
  ACTIVE_CATEGORIES,
  CATEGORIES_PER_DAY,
  QUESTIONS_PER_CAT,
  categoryOf,
} = require('./lib/categories');

const READY_DAYS         = 28; // upcoming days to keep ready, today not counted
const HISTORY_DAYS       = 7; // how far back category usage affects the pick
const DEFAULT_START_DATE = '2026-03-22';
const PREFERRED          = new Set(['easy', 'medium']);

// ── CLI ───────────────────────────────────────────────────────────
class UsageError extends Error {}

function parseArgs(argv) {
  const args = { days: null, ready: null, repairFrom: null, questionsDir: null, bank: null, ttaBank: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const [flag, inline] = a.includes('=') ? a.split(/=(.*)/s) : [a, undefined];
    const value = () => (inline !== undefined ? inline : argv[++i]);
    if (flag === '--days') args.days = value();
    else if (flag === '--ready') args.ready = value();
    else if (flag === '--repair-from') args.repairFrom = value();
    else if (flag === '--questions-dir') args.questionsDir = value();
    else if (flag === '--bank') args.bank = value();
    else if (flag === '--tta-bank') args.ttaBank = value();
    else throw new UsageError(`Unknown argument: ${a}`);
  }

  for (const name of ['days', 'ready']) {
    if (args[name] === '' || args[name] === undefined) args[name] = null;
    if (args[name] === null) continue;
    if (!/^\d+$/.test(String(args[name]))) throw new UsageError(`--${name} must be a whole number, got "${args[name]}"`);
    args[name] = parseInt(args[name], 10);
  }
  if (args.days !== null && args.ready !== null) throw new UsageError('Use either --days or --ready, not both');

  if (args.repairFrom === '' || args.repairFrom === undefined) args.repairFrom = null;
  if (args.repairFrom === 'tomorrow') args.repairFrom = addDaysToDateStr(getTodayInAppTimezone(), 1);
  if (args.repairFrom !== null && !/^\d{4}-\d{2}-\d{2}$/.test(args.repairFrom))
    throw new UsageError(`--repair-from must be YYYY-MM-DD or "tomorrow", got "${args.repairFrom}"`);

  // Repair-only runs don't append days unless --days or --ready is given.
  if (args.days === null && args.ready === null) args.ready = args.repairFrom ? 0 : READY_DAYS;
  return args;
}

// ── Helpers ───────────────────────────────────────────────────────
function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const categoryNames = day => (day.categories || []).map(c => c.name);

// Bank question → day-file question with shuffled options. `source` says
// where it came from (attribution; the app ignores it).
function toDayQuestion(bq) {
  const options = shuffle([bq.correct, ...bq.incorrect]);
  return { q: bq.q, options, answer: options.indexOf(bq.correct), source: bq.source };
}

// ── Pools ─────────────────────────────────────────────────────────
// One pool per active category: its bank questions (from every source) in
// random order, easy and medium first, hard (where allowed) after them.
// Questions already used, or near duplicates of used ones (also across
// sources), are dropped as they are met.
function buildPools(questions) {
  const byCategory = new Map(ACTIVE_CATEGORIES.map(c => [c.name, []]));
  for (const q of questions) byCategory.get(categoryOf(q))?.push(q);
  const pools = new Map();
  for (const cat of ACTIVE_CATEGORIES) {
    const allowed = new Set(cat.difficulties);
    const all = byCategory.get(cat.name).filter(q => allowed.has(q.difficulty));
    pools.set(cat.name, [
      ...shuffle(all.filter(q => PREFERRED.has(q.difficulty))),
      ...shuffle(all.filter(q => !PREFERRED.has(q.difficulty))),
    ]);
  }
  return pools;
}

// Takes `count` questions for `cat` on `date`. On success they are added to
// the usage index and removed from the pool; on failure nothing changes and
// null is returned.
function takeQuestions(ctx, cat, count, date) {
  const pool = ctx.pools.get(cat.name);
  if (!pool) return null;
  const picked = [];
  for (let i = 0; i < pool.length && picked.length < count;) {
    const bq = pool[i];
    const problem = ctx.index.problemWith(bq.q, bq.correct, date);
    if (problem === 'repeat' || problem === 'near-duplicate') { pool.splice(i, 1); continue; }
    i++;
    if (problem) continue; // answer used too recently for this date; may fit another day
    ctx.index.add(bq.q, bq.correct, date);
    picked.push(bq);
  }
  if (picked.length < count) {
    for (const bq of picked) ctx.index.remove(bq.q, bq.correct, date);
    if (pool.length < count) ctx.unavailable.add(cat.name);
    return null;
  }
  const taken = new Set(picked);
  ctx.pools.set(cat.name, pool.filter(q => !taken.has(q)));
  return picked.map(toDayQuestion);
}

// Picks a random category that is not excluded or unavailable.
// Categories in `avoid` (e.g. yesterday's) are skipped when anything else is
// left. The rest are weighted by how many days ago they were last used
// (`history` = category-name lists of previous days, oldest first), so
// rarely-seen categories come up more often without falling into a fixed
// rotation.
function pickCategory({ exclude, avoid = new Set(), unavailable, history = [] }) {
  const candidates = ACTIVE_CATEGORIES.filter(c => !exclude.has(c.name) && !unavailable.has(c.name));
  if (!candidates.length) return null;
  const fresh = candidates.filter(c => !avoid.has(c.name));
  const pool = fresh.length ? fresh : candidates;

  const recentHistory = history.slice(-HISTORY_DAYS);
  const weightOf = cat => {
    for (let i = recentHistory.length - 1; i >= 0; i--) {
      if (recentHistory[i].includes(cat.name)) return recentHistory.length - i; // 1 = yesterday
    }
    return HISTORY_DAYS + 1;
  };
  const weights = pool.map(weightOf);
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r < 0) return pool[i];
  }
  return pool[pool.length - 1];
}

// Fills one category slot: tries categories until one yields enough
// questions. Returns { cat, questions } or null if none can.
function fillCategorySlot(ctx, date, { exclude, avoid, history }) {
  const tried = new Set(exclude);
  for (;;) {
    const cat = pickCategory({ exclude: tried, avoid, unavailable: ctx.unavailable, history });
    if (!cat) return null;
    tried.add(cat.name);
    const questions = takeQuestions(ctx, cat, QUESTIONS_PER_CAT, date);
    if (questions) return { cat, questions };
    if (ctx.unavailable.has(cat.name)) {
      console.log(`    🚫  ${cat.emoji} ${cat.name} has no unused questions left — skipping it for this run.`);
    }
  }
}

// ── Generate new days ─────────────────────────────────────────────
// How many days to append so that `ready` days after today have a file.
function daysToTopUp(questionsDir, ready) {
  const today   = getTodayInAppTimezone();
  const lastDay = loadDailyQuizFiles(questionsDir).at(-1)?.date ?? addDaysToDateStr(DEFAULT_START_DATE, -1);
  return Math.max(0, daysBetween(lastDay, addDaysToDateStr(today, ready)));
}

function generateDays(ctx, questionsDir, count) {
  const days = loadDailyQuizFiles(questionsDir);
  const history = days.slice(-HISTORY_DAYS).map(categoryNames);
  let nextDate = days.length ? addDaysToDateStr(days[days.length - 1].date, 1) : DEFAULT_START_DATE;
  let written = 0;

  for (let i = 0; i < count; i++) {
    const yesterday = new Set(history.length ? history[history.length - 1] : []);
    const dayCats = [];

    while (dayCats.length < CATEGORIES_PER_DAY) {
      const slot = fillCategorySlot(ctx, nextDate, {
        exclude: new Set(dayCats.map(c => c.name)),
        avoid: yesterday,
        history,
      });
      if (!slot) break;
      dayCats.push({ name: slot.cat.name, emoji: slot.cat.emoji, questions: slot.questions });
    }

    if (dayCats.length < CATEGORIES_PER_DAY) {
      for (const c of dayCats) {
        for (const q of c.questions) ctx.index.remove(q.q, correctAnswerOf(q), nextDate);
      }
      console.error(`  ❌  Not enough categories with unused questions to build ${nextDate}. Stopping.\n`);
      break;
    }

    writeDailyQuizFile(questionsDir, { date: nextDate, categories: dayCats });
    console.log(`  💾  ${nextDate}: ${dayCats.map(c => `${c.emoji} ${c.name}`).join(' · ')}`);
    history.push(dayCats.map(c => c.name));
    nextDate = addDaysToDateStr(nextDate, 1);
    written++;
  }
  return written;
}

// ── Repair upcoming days ──────────────────────────────────────────
// Walks the files in date order. For each file on/after `fromDate`, any
// question that breaks a rule against an earlier question (earlier day, or
// earlier the same day) is replaced. Replacements are checked against every
// file, including later ones, so a repair never creates a new problem further on.
function repairDays(ctx, questionsDir, fromDate) {
  const days = loadDailyQuizFiles(questionsDir);
  const earlier = new UsageIndex();
  const stats = { daysChanged: 0, questionsReplaced: 0, categoriesSwapped: 0, unresolved: 0 };
  const answerOf = correctAnswerOf;

  for (let di = 0; di < days.length; di++) {
    const day = days[di];
    const addEarlier = qs => qs.forEach(q => earlier.add(q.q, answerOf(q), day.date));

    if (day.date < fromDate) {
      for (const c of day.categories || []) addEarlier(c.questions || []);
      continue;
    }

    let changed = false;
    for (let ci = 0; ci < day.categories.length; ci++) {
      const cat = day.categories[ci];
      const bad = [];
      const good = [];
      cat.questions.forEach((q, qi) => {
        const problem = earlier.problemWith(q.q, answerOf(q), day.date);
        if (problem) { bad.push(qi); console.log(`  ${day.date}: [${cat.name}] ${problem}: "${q.q.slice(0, 70)}"`); }
        else { good.push(qi); earlier.add(q.q, answerOf(q), day.date); }
      });
      if (!bad.length) continue;

      // The bad questions leave the index of all days before replacements are picked.
      for (const qi of bad) ctx.index.remove(cat.questions[qi].q, answerOf(cat.questions[qi]), day.date);
      const def = ACTIVE_CATEGORIES.find(c => c.name === cat.name);

      // 1) Replace only the bad questions, keeping the category.
      const replacements = def ? takeQuestions(ctx, def, bad.length, day.date) : null;
      if (replacements) {
        bad.forEach((qi, n) => { cat.questions[qi] = replacements[n]; });
        addEarlier(replacements);
        stats.questionsReplaced += bad.length;
        console.log(`    ✅  Replaced within ${cat.name}.`);
        changed = true;
        continue;
      }

      // 2) Swap the whole category for another one, avoiding the categories
      //    of the day before and the day after.
      for (const qi of good) {
        const q = cat.questions[qi];
        earlier.remove(q.q, answerOf(q), day.date);
        ctx.index.remove(q.q, answerOf(q), day.date);
      }
      const neighbours = [days[di - 1], days[di + 1]].filter(Boolean);
      const slot = fillCategorySlot(ctx, day.date, {
        exclude: new Set(categoryNames(day)),
        avoid: new Set(neighbours.flatMap(categoryNames)),
        history: days.slice(Math.max(0, di - HISTORY_DAYS), di).map(categoryNames),
      });
      if (!slot) {
        console.error(`    ❌  Could not find a replacement for ${cat.name} on ${day.date}.`);
        for (const q of cat.questions) ctx.index.add(q.q, answerOf(q), day.date);
        addEarlier(cat.questions);
        stats.unresolved++;
        continue;
      }
      day.categories[ci] = { name: slot.cat.name, emoji: slot.cat.emoji, questions: slot.questions };
      addEarlier(slot.questions);
      stats.questionsReplaced += QUESTIONS_PER_CAT;
      stats.categoriesSwapped++;
      console.log(`    🔁  ${cat.name} → ${slot.cat.emoji} ${slot.cat.name}`);
      changed = true;
    }

    if (changed) {
      writeDailyQuizFile(questionsDir, day);
      stats.daysChanged++;
      console.log(`  💾  ${day.date} rewritten.\n`);
    }
  }
  return stats;
}

// ── Main ──────────────────────────────────────────────────────────
function main() {
  const started = Date.now();
  const args = parseArgs(process.argv.slice(2));
  const questionsDir = path.resolve(args.questionsDir || path.join(__dirname, '..', 'questions'));
  const { questions, banks } = loadBanks({
    ...(args.bank ? { opentdb: path.resolve(args.bank) } : {}),
    ...(args.ttaBank ? { tta: path.resolve(args.ttaBank) } : {}),
  });

  console.log('🧩  Quizle Question Generator (local banks)');
  for (const [id, bank] of Object.entries(banks)) {
    console.log(bank ? `🏦  ${id}: ${bank.questions.length} questions (updated ${bank.updatedAt})` : `🏦  ${id}: no bank yet`);
  }
  const newDays = args.days ?? (args.ready && daysToTopUp(questionsDir, args.ready));
  if (args.repairFrom) console.log(`🛠️   Repairing days from ${args.repairFrom}`);
  if (args.ready) console.log(`📅  Keeping ${args.ready} day(s) ready`);
  if (newDays) console.log(`📅  Generating ${newDays} new day(s)`);
  console.log('');

  const unknown = CATEGORIES.flatMap(c => c.sources).filter(id => !banks.opentdb.categories[id]);
  if (unknown.length) throw new Error(`lib/categories.js uses OpenTDB ids missing from the bank: ${unknown.join(', ')}`);

  // Every question in every file counts as used, for both modes.
  const ctx = {
    index: UsageIndex.fromDays(loadDailyQuizFiles(questionsDir)),
    pools: buildPools(questions),
    unavailable: new Set(), // categories that can't supply questions in this run
  };
  let ok = true;

  if (args.repairFrom) {
    const stats = repairDays(ctx, questionsDir, args.repairFrom);
    console.log(`🛠️   Repair: ${stats.daysChanged} day(s) changed, ${stats.questionsReplaced} question(s) replaced ` +
                `(${stats.categoriesSwapped} category swap(s)), ${stats.unresolved} unresolved.\n`);
    if (stats.unresolved) ok = false;
  }

  if (newDays > 0) {
    const written = generateDays(ctx, questionsDir, newDays);
    console.log(`\n📅  Added ${written} of ${newDays} requested day(s).`);
    if (written < newDays) ok = false;
  }

  if (ctx.unavailable.size) {
    console.log(`ℹ️   Categories without enough unused questions: ${[...ctx.unavailable].join(', ')}`);
  }
  console.log(`⏱️   ${((Date.now() - started) / 1000).toFixed(1)} s`);

  if (!ok) {
    console.error('\n❌  Finished with problems (see above).');
    process.exitCode = 1;
  } else {
    console.log('\n✅  Done.');
  }
}

try {
  main();
} catch (err) {
  console.error(err instanceof UsageError ? `Error: ${err.message}` : err);
  process.exit(1);
}
