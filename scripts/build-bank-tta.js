#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// scripts/build-bank-tta.js  –  collect The Trivia API's questions
//
// Usage:
//   node scripts/build-bank-tta.js                  # update bank/the-trivia-api.json
//   node scripts/build-bank-tta.js --max-requests 300
//
// The Trivia API (https://the-trivia-api.com) serves English multiple-choice
// questions without an API key, for free, for non-commercial use (CC BY-NC
// 4.0). Without a key it only hands out random questions, up to 50 a
// request, so the script works one category × difficulty at a time:
//   1. it asks how many questions the API has there (/v2/questions/count),
//   2. if the bank already has that many, it moves on (no more requests),
//   3. otherwise it asks for random questions until it has them all, gets
//      nothing new SATURATED_AFTER times in a row, or hits the request cap.
//      The API's count for a finished bucket is kept in "apiCounts", and a
//      bucket whose count has not changed since is skipped next time (the
//      count includes a few questions random draws never return).
// Questions the bank can't use (repeated options, or the same text as one it
// already has) are listed under
// "skipped", so they don't look new next time.
// New questions are added to the bank; questions are never removed, so a
// half-finished run only ever adds. The first run takes a few hundred
// requests; later ones only fetch what was added since.
//
// Requests are spaced REQUEST_GAP_MS apart (the API allows 20 every 5
// seconds without a key) and a 429 waits for Retry-After.
// ─────────────────────────────────────────────────────────────────

'use strict';

const { SOURCES, loadBank, writeBank, makeTtaBankQuestion, sameQuestions } = require('./lib/bank');

// TTA_BASE_URL only exists so the script can be tried against a local mock.
const BASE_URL        = (process.env.TTA_BASE_URL || 'https://the-trivia-api.com').replace(/\/$/, '');
const REQUEST_GAP_MS  = Number(process.env.TTA_REQUEST_GAP_MS ?? 400); // ≈ 2.5 a second; the limit is 4
const BATCH_SIZE      = 50;  // the most the API returns without a key
const SATURATED_AFTER = 12;  // requests in a row with nothing new: assume the bucket is complete
const MAX_RETRIES     = 5;
const TIMEOUT_MS      = 30_000;
const DEFAULT_MAX_REQUESTS = 2000;

const CATEGORIES = {
  arts_and_literature: 'Arts & Literature',
  film_and_tv:         'Film & TV',
  food_and_drink:      'Food & Drink',
  general_knowledge:   'General Knowledge',
  geography:           'Geography',
  history:             'History',
  music:               'Music',
  science:             'Science',
  society_and_culture: 'Society & Culture',
  sport_and_leisure:   'Sport & Leisure',
};
const DIFFICULTIES = ['easy', 'medium', 'hard'];

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** GET → parsed JSON, spaced out, retrying on 429 and network errors. */
function makeClient({ fetchImpl = fetch, gapMs = REQUEST_GAP_MS, log = console } = {}) {
  let last = 0;
  let calls = 0;
  async function get(pathAndQuery) {
    let lastErr = null;
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      const wait = last + gapMs - Date.now();
      if (wait > 0) await sleep(wait);
      last = Date.now();
      calls++;
      try {
        const res = await fetchImpl(`${BASE_URL}${pathAndQuery}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (res.status === 429) {
          const retry = Number(res.headers.get('retry-after')) || 5;
          log.warn(`  ⏳  Rate limited, waiting ${retry} s…`);
          await sleep(retry * 1000);
          continue;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } catch (err) {
        lastErr = err;
        log.warn(`  ⚠️  ${pathAndQuery}: ${err.message}, retrying…`);
        await sleep(gapMs * attempt * 2);
      }
    }
    throw lastErr || new Error(`Rate limited too many times: ${pathAndQuery}`);
  }
  return { get, calls: () => calls };
}

const bucketQuery = (category, difficulty) =>
  `types=text_choice&categories=${category}&difficulties=${difficulty}`;

/**
 * Brings one category × difficulty up to date. `known` maps every TTA id seen
 * (all buckets, kept or skipped), `texts` the bank ids (normalized text) kept;
 * new bank questions go to `out`, unusable ones to `skipped`.
 * Returns { target, had, added, requests, complete }.
 */
async function harvestBucket(client, category, difficulty, { known, texts, out, skipped, budget, doneAt }) {
  const { count: target } = await client.get(`/v2/questions/count?${bucketQuery(category, difficulty)}`);
  const have = () => [...known.values()].filter(q => q.category === category && q.difficulty === difficulty).length;
  const had = have();
  // Finished before at this same API count: nothing new to look for
  if (doneAt === target) return { target, had, added: 0, requests: 0, complete: true, unchanged: true };
  let requests = 0;
  let added = 0;
  let dry = 0;
  while (have() < target && dry < SATURATED_AFTER && budget.left > 0) {
    budget.left--;
    requests++;
    const batch = await client.get(`/v2/questions?${bucketQuery(category, difficulty)}&limit=${BATCH_SIZE}`);
    let fresh = 0;
    for (const r of Array.isArray(batch) ? batch : []) {
      if (known.has(String(r.id))) continue;
      const q = makeTtaBankQuestion(r);
      // Unusable ones are remembered too, so they don't count as new next time
      if (q && !texts.has(q.id)) { known.set(q.ttaId, q); texts.add(q.id); out.push(q); added++; }
      else { const s = { ttaId: String(r.id), category, difficulty }; known.set(s.ttaId, s); skipped.push(s); }
      fresh++;
    }
    dry = fresh ? 0 : dry + 1;
  }
  // Complete, or random draws stopped finding anything new: done at this count
  return { target, had, added, requests, complete: have() >= target || dry >= SATURATED_AFTER };
}

/** Runs every bucket. `previous` is the bank as it was (or null). */
async function harvest(client, previous, { maxRequests = DEFAULT_MAX_REQUESTS, log = console } = {}) {
  const questions = previous ? [...previous.questions] : [];
  const skipped = previous && Array.isArray(previous.skipped) ? [...previous.skipped] : [];
  const known = new Map([...questions, ...skipped].map(q => [q.ttaId, q]));
  const texts = new Set(questions.map(q => q.id)); // one bank entry per normalized text
  const apiCounts = { ...(previous && previous.apiCounts) }; // "category/difficulty" → API count when last finished
  const budget = { left: maxRequests };
  const report = [];
  for (const category of Object.keys(CATEGORIES)) {
    for (const difficulty of DIFFICULTIES) {
      const key = `${category}/${difficulty}`;
      const r = await harvestBucket(client, category, difficulty, { known, texts, out: questions, skipped, budget, doneAt: apiCounts[key] });
      if (r.complete) apiCounts[key] = r.target;
      else delete apiCounts[key];
      report.push({ category, difficulty, ...r });
      log.log(`  ${r.complete ? '✅' : '…'}  ${category.padEnd(20)} ${difficulty.padEnd(6)} ` +
              `${String(r.had + r.added).padStart(5)} / ${String(r.target).padStart(5)} in the API ` +
              (r.unchanged ? '(unchanged)' : `(+${r.added}, ${r.requests} request${r.requests === 1 ? '' : 's'})`));
    }
  }
  return { questions, skipped, apiCounts, report, budgetLeft: budget.left };
}

function parseArgs(argv) {
  const args = { maxRequests: DEFAULT_MAX_REQUESTS };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--max-requests') args.maxRequests = Number(argv[++i]);
    else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  if (!Number.isInteger(args.maxRequests) || args.maxRequests < 0) throw new Error('--max-requests must be a whole number');
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const file = SOURCES.tta.file;
  console.log('🏦  Updating The Trivia API question bank\n');

  const previous = loadBank({ optional: true, file });
  const client = makeClient();
  const { questions, skipped, apiCounts, report } = await harvest(client, previous, { maxRequests: args.maxRequests });

  const incomplete = report.filter(r => !r.complete);
  const added = questions.length - (previous ? previous.questions.length : 0);
  console.log(`\n  ${questions.length} questions in the bank (+${added}); ${client.calls()} API requests.`);
  if (incomplete.length) {
    console.log(`  ℹ️   ${incomplete.length} bucket(s) not finished: the request cap was reached; the next run continues.`);
  }

  const sameCounts = JSON.stringify(previous && previous.apiCounts) === JSON.stringify(apiCounts);
  if (previous && sameQuestions(previous.questions, questions) && (previous.skipped || []).length === skipped.length && sameCounts) {
    console.log(`\nℹ️   No changes (${file} left as is).`);
    return;
  }
  writeBank({ categories: CATEGORIES, questions, skipped, apiCounts }, file, 'tta');
  console.log(`\n💾  Wrote ${questions.length} questions to ${file}`);
}

if (require.main === module) {
  main().catch(err => {
    console.error(`\n❌  ${err.message}`);
    process.exit(1);
  });
}

module.exports = { harvest, harvestBucket, makeClient, CATEGORIES };
