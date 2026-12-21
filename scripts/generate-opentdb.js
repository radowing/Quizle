#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// scripts/generate-opentdb.js  –  Quizle question generator
// Source: Open Trivia Database (opentdb.com) — no API key required
//
// Usage:
//   node scripts/generate-opentdb.js                        # append 7 new days (default)
//   node scripts/generate-opentdb.js --days 14              # append 14 new days
//   node scripts/generate-opentdb.js --repair-from tomorrow # fix repeats in upcoming days
//   node scripts/generate-opentdb.js --repair-from 2026-12-23 --days 7
//
// Guarantees:
//   • A question already used on any day is never written again (comparison
//     ignores case, punctuation and spacing — see normalizeQuestionText).
//   • When a category runs out of unused questions it is marked exhausted for
//     the run and another category is picked instead; a repeat is never used
//     as a fallback.
//   • --repair-from rewrites only files dated on/after the given date
//     ("tomorrow" = tomorrow in Europe/Athens). Repeated questions are replaced
//     from the same category when possible, otherwise the whole category is
//     swapped for another one.
//
// Exit code is 1 if fewer days than requested could be written or a repair
// could not be completed; whatever was written successfully stays on disk.
// ─────────────────────────────────────────────────────────────────

'use strict';

const path  = require('path');
const https = require('https');
const {
  addDaysToDateStr,
  getTodayInAppTimezone,
  normalizeQuestionText,
  loadDailyQuizFiles,
  buildUsedQuestionsSet,
  writeDailyQuizFile,
} = require('./lib/questions-store');

// ── Category map: display name + emoji + OpenTDB category ID ──────
const CATEGORIES = [
  { name: 'General Knowledge', emoji: '🧠', id: 9  },
  { name: 'History',           emoji: '📜', id: 23 },
  { name: 'Science',           emoji: '🔬', id: 17 },
  { name: 'Geography',         emoji: '🌍', id: 22 },
  { name: 'Sports',            emoji: '⚽', id: 21 },
  { name: 'Mythology',         emoji: '⚡', id: 20 },
  { name: 'Art & Culture',     emoji: '🎨', id: 25 },
  { name: 'Movies',            emoji: '🎬', id: 11 },
  { name: 'Music',             emoji: '🎵', id: 12 },
  { name: 'TV & Series',       emoji: '📺', id: 14 },
  { name: 'Technology',        emoji: '💻', id: 18 },
  { name: 'Animals',           emoji: '🦁', id: 27 },
  { name: 'Video Games',       emoji: '🎮', id: 15 },
  { name: 'Famous People',     emoji: '🌟', id: 26 },
];

const CATEGORIES_PER_DAY    = 3;
const QUESTIONS_PER_CAT     = 3;
const DIFFICULTIES          = ['easy', 'medium'];
const HISTORY_DAYS          = 7;      // how far back category usage affects the pick
const DEFAULT_START_DATE    = '2026-03-22';
const RATE_LIMIT_MS         = Number(process.env.OPENTDB_RATE_LIMIT_MS) || 5500; // OpenTDB: one request per IP every 5 s
const BATCH_SIZE            = 10;     // questions requested per API call
const MAX_CANDIDATES_PER_Q  = 2000;   // safety net only: with a token, exhaustion is detected exactly
const MAX_DUPS_WITHOUT_TOKEN = 40;    // without a session token we can't detect exhaustion exactly
const FETCH_ATTEMPTS        = 3;      // retries on network / API errors per category

// ── CLI ───────────────────────────────────────────────────────────
class UsageError extends Error {}

function parseArgs(argv) {
  const args = { days: null, repairFrom: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const [flag, inline] = a.includes('=') ? a.split(/=(.*)/s) : [a, undefined];
    const value = () => (inline !== undefined ? inline : argv[++i]);
    if (flag === '--days') args.days = value();
    else if (flag === '--repair-from') args.repairFrom = value();
    else throw new UsageError(`Unknown argument: ${a}`);
  }

  if (args.days === '' || args.days === undefined) args.days = null;
  if (args.days !== null) {
    if (!/^\d+$/.test(String(args.days))) throw new UsageError(`--days must be a whole number, got "${args.days}"`);
    args.days = parseInt(args.days, 10);
  }

  if (args.repairFrom === '' || args.repairFrom === undefined) args.repairFrom = null;
  if (args.repairFrom === 'tomorrow') args.repairFrom = addDaysToDateStr(getTodayInAppTimezone(), 1);
  if (args.repairFrom !== null && !/^\d{4}-\d{2}-\d{2}$/.test(args.repairFrom))
    throw new UsageError(`--repair-from must be YYYY-MM-DD or "tomorrow", got "${args.repairFrom}"`);

  // Repair-only runs don't append days unless --days is given explicitly.
  if (args.days === null) args.days = args.repairFrom ? 0 : 7;
  return args;
}

// ── Helpers ───────────────────────────────────────────────────────
const sleep = ms => new Promise(r => setTimeout(r, ms));

function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const randomItem = arr => arr[Math.floor(Math.random() * arr.length)];

function decodeB64(str) {
  return Buffer.from(str, 'base64').toString('utf-8');
}

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode === 429) return resolve({ response_code: 5 });
        if (res.statusCode < 200 || res.statusCode >= 300)
          return reject(new Error(`HTTP ${res.statusCode}: ${data.slice(0, 200)}`));
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error(`JSON parse error: ${e.message}\nRaw: ${data.slice(0, 300)}`)); }
      });
    });
    req.setTimeout(30_000, () => req.destroy(new Error('Request timed out')));
    req.on('error', reject);
  });
}

// ── OpenTDB client ────────────────────────────────────────────────
// Keeps one session token for the whole run, so the API never serves the same
// question twice. When the API reports that a (category, difficulty) query has
// nothing left for this token (code 4), that query is marked exhausted: every
// question it ever returned is either already used or was taken in this run.
// The token is deliberately never reset — resetting only brings back repeats.
class OpenTDBClient {
  constructor() {
    this.token     = null;
    this.lastCall  = 0;
    this.calls     = 0;
    this.buffers   = new Map(); // queryKey → decoded questions not yet consumed
    this.exhausted = new Set(); // queryKeys with nothing left
    this.lowStock  = new Set(); // queryKeys with fewer than BATCH_SIZE left: ask one at a time
    this.initialized = false;
  }

  static queryKey(cat, difficulty) {
    return `${cat.id}:${difficulty}`;
  }

  async init() {
    this.initialized = true;
    try {
      const res = await this.request('https://opentdb.com/api_token.php?command=request');
      if (res.response_code !== 0) throw new Error(`response_code ${res.response_code}`);
      this.token = res.token;
      console.log('🎫  Session token obtained.\n');
    } catch (err) {
      console.warn(`⚠️  Could not obtain session token (${err.message}). Exhaustion will be estimated.\n`);
    }
  }

  async request(url) {
    for (let attempt = 1; attempt <= 4; attempt++) {
      const wait = this.lastCall + RATE_LIMIT_MS - Date.now();
      if (wait > 0) await sleep(wait);
      this.lastCall = Date.now();
      this.calls++;
      const res = await httpsGet(url);
      if (res.response_code !== 5) return res; // 5 = rate limited
      console.warn('    ⏳  Rate limited by OpenTDB, waiting…');
      await sleep(RATE_LIMIT_MS * attempt);
    }
    throw new Error('Rate limited by OpenTDB too many times');
  }

  isExhausted(cat, difficulty) {
    return this.exhausted.has(OpenTDBClient.queryKey(cat, difficulty));
  }

  isCategoryExhausted(cat) {
    return DIFFICULTIES.every(d => this.isExhausted(cat, d));
  }

  markCategoryExhausted(cat) {
    for (const d of DIFFICULTIES) this.exhausted.add(OpenTDBClient.queryKey(cat, d));
  }

  // Returns the next question the API hands out for this query, or null when
  // the query is exhausted.
  async nextCandidate(cat, difficulty) {
    const key = OpenTDBClient.queryKey(cat, difficulty);
    if (this.exhausted.has(key)) return null;
    if (!this.initialized) await this.init();
    const buffer = this.buffers.get(key);
    if (buffer && buffer.length) return buffer.shift();

    // Ask for a batch first; when fewer than BATCH_SIZE are left the API
    // answers with code 1 or 4, so fall back to single questions and keep
    // asking one at a time for this query from then on.
    const amounts = this.lowStock.has(key) ? [1] : [BATCH_SIZE, 1];
    for (const amount of amounts) {
      let url = `https://opentdb.com/api.php?amount=${amount}&category=${cat.id}` +
                `&difficulty=${difficulty}&type=multiple&encode=base64`;
      if (this.token) url += `&token=${this.token}`;
      const res = await this.request(url);

      if (res.response_code === 0 && Array.isArray(res.results) && res.results.length) {
        const decoded = res.results.map(r => {
          const correct = decodeB64(r.correct_answer);
          const options = shuffle([correct, ...r.incorrect_answers.map(decodeB64)]);
          return { q: decodeB64(r.question), options, answer: options.indexOf(correct) };
        });
        this.buffers.set(key, decoded.slice(1));
        return decoded[0];
      }
      if (res.response_code === 3) {
        throw new Error('Session token not found (expired?)');
      }
      if (res.response_code !== 1 && res.response_code !== 4) {
        throw new Error(`OpenTDB error for "${cat.name}" (${difficulty}): response_code ${res.response_code}`);
      }
      this.lowStock.add(key);
    }

    this.exhausted.add(key);
    return null;
  }
}

function isUsableQuestion(q) {
  if (!q || typeof q.q !== 'string' || !q.q.trim()) return false;
  if (!Array.isArray(q.options) || q.options.length !== 4) return false;
  if (q.options.some(o => typeof o !== 'string' || !o.trim())) return false;
  if (new Set(q.options.map(o => o.trim().toLowerCase())).size !== 4) return false;
  return Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4;
}

// ── Question selection ────────────────────────────────────────────
// Returns one question whose normalized text is not in usedQs, or null if
// the category has nothing unused left.
async function nextUniqueQuestion(api, cat, usedQs) {
  let dupsInARow = 0;
  for (let i = 0; i < MAX_CANDIDATES_PER_Q; i++) {
    const open = DIFFICULTIES.filter(d => !api.isExhausted(cat, d));
    if (!open.length) return null;
    const candidate = await api.nextCandidate(cat, randomItem(open));
    if (!candidate) continue; // that difficulty just ran out; try the other
    if (!isUsableQuestion(candidate)) continue;

    const key = normalizeQuestionText(candidate.q);
    if (!usedQs.has(key)) return { question: candidate, key };

    dupsInARow++;
    if (!api.token && dupsInARow >= MAX_DUPS_WITHOUT_TOKEN) {
      api.markCategoryExhausted(cat);
      return null;
    }
  }
  console.warn(`    ⚠️  Gave up on "${cat.name}" after ${MAX_CANDIDATES_PER_Q} candidates.`);
  api.markCategoryExhausted(cat);
  return null;
}

// Fetches `count` unused questions from one category. On success the new
// questions are added to usedQs; on failure usedQs is left untouched and null
// is returned. Network/API errors are retried a few times.
async function fetchUniqueQuestions(api, cat, usedQs, count) {
  for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt++) {
    const picked = [];
    try {
      while (picked.length < count) {
        const next = await nextUniqueQuestion(api, cat, usedQs);
        if (!next) break;
        usedQs.add(next.key);
        picked.push(next);
      }
    } catch (err) {
      picked.forEach(p => usedQs.delete(p.key));
      console.warn(`    ⚠️  ${cat.name} attempt ${attempt}/${FETCH_ATTEMPTS} failed: ${err.message}`);
      continue;
    }
    if (picked.length === count) return picked.map(p => p.question);
    picked.forEach(p => usedQs.delete(p.key)); // not enough left — roll back
    return null;
  }
  return null;
}

// Picks a random category that is not excluded or unavailable.
// Categories in `avoid` (e.g. yesterday's) are skipped when anything else is
// left. The rest are weighted by how many days ago they were last used
// (`history` = category-name lists of previous days, oldest first), so
// rarely-seen categories come up more often without falling into a fixed
// rotation.
function pickCategory({ exclude, avoid = new Set(), unavailable, history = [] }) {
  const candidates = CATEGORIES.filter(c => !exclude.has(c.name) && !unavailable.has(c.name));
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

// Fills one category slot: tries random categories until one yields `count`
// unused questions. Returns { cat, questions } or null if no category can.
async function fillCategorySlot(api, ctx, { exclude, avoid, history }) {
  const tried = new Set(exclude);
  for (;;) {
    const cat = pickCategory({ exclude: tried, avoid, unavailable: ctx.unavailable, history });
    if (!cat) return null;
    tried.add(cat.name);
    const questions = await fetchUniqueQuestions(api, cat, ctx.usedQs, QUESTIONS_PER_CAT);
    if (questions) return { cat, questions };
    if (api.isCategoryExhausted(cat)) {
      console.log(`    🚫  ${cat.emoji} ${cat.name} has no unused questions left — skipping it for this run.`);
    } else {
      console.log(`    ⚠️  ${cat.emoji} ${cat.name} failed — skipping it for this run.`);
    }
    ctx.unavailable.add(cat.name);
  }
}

// ── Generate new days ─────────────────────────────────────────────
async function generateDays(api, ctx, questionsDir, count) {
  const days = loadDailyQuizFiles(questionsDir);
  const history = days.slice(-HISTORY_DAYS).map(d => (d.categories || []).map(c => c.name));
  let nextDate = days.length ? addDaysToDateStr(days[days.length - 1].date, 1) : DEFAULT_START_DATE;
  let written = 0;

  for (let i = 0; i < count; i++) {
    const yesterday = new Set(history.length ? history[history.length - 1] : []);
    const dayCats = [];
    console.log(`  ${nextDate}:`);

    while (dayCats.length < CATEGORIES_PER_DAY) {
      const slot = await fillCategorySlot(api, ctx, {
        exclude: new Set(dayCats.map(c => c.name)),
        avoid: yesterday,
        history,
      });
      if (!slot) break;
      dayCats.push({ name: slot.cat.name, emoji: slot.cat.emoji, questions: slot.questions });
      console.log(`    ✅  ${slot.cat.emoji} ${slot.cat.name}`);
    }

    if (dayCats.length < CATEGORIES_PER_DAY) {
      // Release the questions we took so the numbers stay honest, then stop:
      // later days would fail the same way.
      for (const c of dayCats) for (const q of c.questions) ctx.usedQs.delete(normalizeQuestionText(q.q));
      console.error(`  ❌  Not enough categories with unused questions to build ${nextDate}. Stopping.\n`);
      break;
    }

    writeDailyQuizFile(questionsDir, { date: nextDate, categories: dayCats });
    console.log(`  💾  ${nextDate} written.\n`);
    history.push(dayCats.map(c => c.name));
    nextDate = addDaysToDateStr(nextDate, 1);
    written++;
  }
  return written;
}

// ── Repair upcoming days ──────────────────────────────────────────
// Walks the files in date order. For each file on/after `fromDate`, any
// question that already appeared on an earlier day (or earlier the same day)
// is replaced. New questions are also checked against every existing file,
// including later ones, so a repair never creates a new repeat further on.
async function repairDays(api, ctx, questionsDir, fromDate) {
  const days = loadDailyQuizFiles(questionsDir);
  const seenBefore = new Set();
  const stats = { daysChanged: 0, questionsReplaced: 0, categoriesSwapped: 0, unresolved: 0 };

  for (let di = 0; di < days.length; di++) {
    const day = days[di];
    const keysOf = qs => qs.map(q => normalizeQuestionText(q.q));

    if (day.date < fromDate) {
      for (const c of day.categories || []) keysOf(c.questions || []).forEach(k => seenBefore.add(k));
      continue;
    }

    const sameDay = new Set();
    let changed = false;

    for (let ci = 0; ci < day.categories.length; ci++) {
      const cat  = day.categories[ci];
      const keys = keysOf(cat.questions);
      const dupIdx = [];
      const local = new Set();
      keys.forEach((k, qi) => {
        if (seenBefore.has(k) || sameDay.has(k) || local.has(k)) dupIdx.push(qi);
        local.add(k);
      });

      if (!dupIdx.length) {
        keys.forEach(k => sameDay.add(k));
        continue;
      }

      console.log(`  ${day.date}: ${cat.name} has ${dupIdx.length} repeated question(s).`);
      const def = CATEGORIES.find(c => c.name === cat.name);

      // 1) Replace only the repeated questions, keeping the category.
      let replacements = null;
      if (def && !ctx.unavailable.has(def.name) && !api.isCategoryExhausted(def)) {
        replacements = await fetchUniqueQuestions(api, def, ctx.usedQs, dupIdx.length);
      }
      if (replacements) {
        dupIdx.forEach((qi, n) => { cat.questions[qi] = replacements[n]; });
        stats.questionsReplaced += dupIdx.length;
        console.log(`    ✅  Replaced within ${cat.name}.`);
      } else {
        // 2) Swap the whole category for another one.
        if (def && api.isCategoryExhausted(def)) {
          ctx.unavailable.add(def.name);
          console.log(`    🚫  ${cat.name} has no unused questions left.`);
        }
        // Avoid the categories of the day before and the day after.
        const neighbours = [days[di - 1], days[di + 1]].filter(Boolean);
        const avoid = new Set(neighbours.flatMap(d => (d.categories || []).map(c => c.name)));
        const history = days.slice(Math.max(0, di - HISTORY_DAYS), di).map(d => (d.categories || []).map(c => c.name));
        const slot = await fillCategorySlot(api, ctx, {
          exclude: new Set(day.categories.map(c => c.name)),
          avoid,
          history,
        });
        if (!slot) {
          console.error(`    ❌  Could not find a replacement for ${cat.name} on ${day.date}.`);
          stats.unresolved++;
          keys.forEach(k => sameDay.add(k));
          continue;
        }
        day.categories[ci] = { name: slot.cat.name, emoji: slot.cat.emoji, questions: slot.questions };
        stats.questionsReplaced += QUESTIONS_PER_CAT;
        stats.categoriesSwapped++;
        console.log(`    🔁  ${cat.name} → ${slot.cat.emoji} ${slot.cat.name}`);
      }
      changed = true;
      keysOf(day.categories[ci].questions).forEach(k => sameDay.add(k));
    }

    sameDay.forEach(k => seenBefore.add(k));
    if (changed) {
      writeDailyQuizFile(questionsDir, day);
      stats.daysChanged++;
      console.log(`  💾  ${day.date} rewritten.\n`);
    }
  }
  return stats;
}

// ── Main ──────────────────────────────────────────────────────────
async function main() {
  const args = parseArgs(process.argv.slice(2));
  const questionsDir = path.join(__dirname, '..', 'questions');

  console.log('🧩  Quizle Question Generator (OpenTDB)');
  if (args.repairFrom) console.log(`🛠️   Repairing repeats in days from ${args.repairFrom}`);
  if (args.days) console.log(`📅  Generating ${args.days} new day(s)`);
  console.log('');

  // Every question in every file counts as used, for both modes.
  const ctx = {
    usedQs: buildUsedQuestionsSet(loadDailyQuizFiles(questionsDir)),
    unavailable: new Set(), // categories that can't supply questions in this run
  };
  console.log(`📋  ${ctx.usedQs.size} distinct questions already in questions/.\n`);

  // The session token is requested on the first real API call, so a repair
  // run with nothing to fix never touches the network.
  const api = new OpenTDBClient();
  let ok = true;

  if (args.repairFrom) {
    const stats = await repairDays(api, ctx, questionsDir, args.repairFrom);
    console.log(`🛠️   Repair: ${stats.daysChanged} day(s) changed, ${stats.questionsReplaced} question(s) replaced ` +
                `(${stats.categoriesSwapped} category swap(s)), ${stats.unresolved} unresolved.\n`);
    if (stats.unresolved) ok = false;
  }

  if (args.days > 0) {
    const written = await generateDays(api, ctx, questionsDir, args.days);
    console.log(`📅  Added ${written} of ${args.days} requested day(s).\n`);
    if (written < args.days) ok = false;
  }

  if (ctx.unavailable.size) {
    console.log(`ℹ️   Categories without enough unused questions in this run: ${[...ctx.unavailable].join(', ')}`);
  }
  console.log(`🌐  OpenTDB requests: ${api.calls}`);

  if (!ok) {
    console.error('\n❌  Finished with problems (see above).');
    process.exitCode = 1;
  } else {
    console.log('\n✅  Done.');
  }
}

main().catch(err => {
  console.error(err instanceof UsageError ? `Error: ${err.message}` : err);
  process.exit(1);
});
