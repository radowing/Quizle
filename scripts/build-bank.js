#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// scripts/build-bank.js  –  download the whole Open Trivia Database
//
// Usage:
//   node scripts/build-bank.js            # rebuild bank/opentdb.json
//   node scripts/build-bank.js --force    # write even if the bank shrank a lot
//
// Downloads every multiple-choice question of every category and difficulty
// (amount=50 per request, one session token, so nothing is served twice) and
// writes them to bank/opentdb.json, one question per line, sorted, each with a
// stable id: the hash of its normalized text (see lib/bank.js).
//
// The bank is only written when the download finished and the question list
// actually changed. A bank that would shrink by more than 5% is refused
// unless --force is given, so a half-broken API never wipes the bank.
//
// OpenTDB allows one request per IP every 5 seconds, so a full run takes
// about ten minutes. Cloud containers can't reach opentdb.com: run it through
// the GitHub Action.
// ─────────────────────────────────────────────────────────────────

'use strict';

const http  = require('http');
const https = require('https');
const { BANK_PATH, loadBank, writeBank, makeBankQuestion, sameQuestions } = require('./lib/bank');

// OPENTDB_BASE_URL only exists so the script can be tried against a local mock.
const BASE_URL       = (process.env.OPENTDB_BASE_URL || 'https://opentdb.com').replace(/\/$/, '');
const RATE_LIMIT_MS  = Number(process.env.OPENTDB_RATE_LIMIT_MS) || 5500; // one request per IP every 5 s
const BATCH_SIZE     = 50;   // the API maximum
const MAX_SHRINK     = 0.05; // refuse to drop more than 5% of the bank without --force
const MAX_RETRIES    = 5;
const TIMEOUT_MS     = 30_000;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const decodeB64 = str => Buffer.from(str, 'base64').toString('utf-8');

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('http://') ? http : https;
    const req = client.get(url, res => {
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
    req.setTimeout(TIMEOUT_MS, () => req.destroy(new Error('Request timed out')));
    req.on('error', reject);
  });
}

let lastCall = 0;
let calls = 0;

// Rate-limited GET with retries on rate limiting and network errors.
async function request(url) {
  let lastErr = null;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const wait = lastCall + RATE_LIMIT_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();
    calls++;
    try {
      const res = await httpsGet(url);
      if (res.response_code !== 5) return res; // 5 = rate limited
      console.warn('  ⏳  Rate limited by OpenTDB, waiting…');
    } catch (err) {
      lastErr = err;
      console.warn(`  ⚠️  Request failed (${err.message}), retrying…`);
    }
    await sleep(RATE_LIMIT_MS * attempt);
  }
  throw lastErr || new Error('Rate limited by OpenTDB too many times');
}

// OpenTDB's categories (api_category.php), used if that endpoint fails.
const KNOWN_CATEGORIES = {
  9: 'General Knowledge', 10: 'Entertainment: Books', 11: 'Entertainment: Film',
  12: 'Entertainment: Music', 13: 'Entertainment: Musicals & Theatres', 14: 'Entertainment: Television',
  15: 'Entertainment: Video Games', 16: 'Entertainment: Board Games', 17: 'Science & Nature',
  18: 'Science: Computers', 19: 'Science: Mathematics', 20: 'Mythology', 21: 'Sports', 22: 'Geography',
  23: 'History', 24: 'Politics', 25: 'Art', 26: 'Celebrities', 27: 'Animals', 28: 'Vehicles',
  29: 'Entertainment: Comics', 30: 'Science: Gadgets', 31: 'Entertainment: Japanese Anime & Manga',
  32: 'Entertainment: Cartoon & Animations',
};

async function fetchCategoryNames() {
  try {
    const res = await request(`${BASE_URL}/api_category.php`);
    if (!res || !Array.isArray(res.trivia_categories)) throw new Error('unexpected response');
    return new Map(res.trivia_categories.map(c => [c.name, c.id]));
  } catch (err) {
    console.warn(`  ⚠️  Could not read the category list (${err.message}); using the built-in one.`);
    return new Map(Object.entries(KNOWN_CATEGORIES).map(([id, name]) => [name, Number(id)]));
  }
}

async function requestToken() {
  const res = await request(`${BASE_URL}/api_token.php?command=request`);
  if (res.response_code !== 0 || !res.token) throw new Error(`Could not get a session token (response_code ${res.response_code})`);
  return res.token;
}

// Walks the whole database with one token. When fewer than `amount`
// questions are left the API answers code 1 or 4 without using any up, so
// the amount is halved until it reaches 1; code 1/4 at amount 1 means done.
async function downloadAll(token, categoryIds) {
  const raw = [];
  let amount = BATCH_SIZE;
  for (;;) {
    const url = `${BASE_URL}/api.php?amount=${amount}&type=multiple&encode=base64&token=${token}`;
    const res = await request(url);
    if (res.response_code === 0 && Array.isArray(res.results) && res.results.length) {
      for (const r of res.results) {
        const categoryName = decodeB64(r.category);
        const category = categoryIds.get(categoryName);
        if (!category) throw new Error(`Unknown category "${categoryName}"`);
        raw.push({
          category,
          difficulty: decodeB64(r.difficulty),
          q: decodeB64(r.question),
          correct: decodeB64(r.correct_answer),
          incorrect: r.incorrect_answers.map(decodeB64),
        });
      }
      if (raw.length % 500 < res.results.length) console.log(`  📥  ${raw.length} questions downloaded…`);
      continue;
    }
    if (res.response_code === 3) throw new Error('Session token not found (expired?)');
    if (res.response_code !== 1 && res.response_code !== 4)
      throw new Error(`OpenTDB error: response_code ${res.response_code}`);
    if (amount === 1) break;
    amount = Math.max(1, Math.floor(amount / 2));
  }
  console.log(`  📥  ${raw.length} questions downloaded.`);
  return raw;
}

async function main() {
  const force = process.argv.includes('--force');
  const unknown = process.argv.slice(2).filter(a => a !== '--force');
  if (unknown.length) throw new Error(`Unknown argument(s): ${unknown.join(' ')}`);

  console.log('🏦  Building the OpenTDB question bank\n');
  const categoryIds = await fetchCategoryNames();
  const categories = Object.fromEntries([...categoryIds].map(([name, id]) => [id, name]));
  const token = await requestToken();
  const raw = await downloadAll(token, categoryIds);

  // Deduplicate by id (same normalized text); keep the lowest category id so
  // the choice is stable between runs.
  raw.sort((a, b) => a.category - b.category);
  const byId = new Map();
  let skipped = 0;
  for (const r of raw) {
    const q = makeBankQuestion(r);
    if (!q) { skipped++; continue; }
    if (!byId.has(q.id)) byId.set(q.id, q);
  }
  const questions = [...byId.values()];
  console.log(`  ✅  ${raw.length} downloaded, ${questions.length} kept ` +
              `(${raw.length - questions.length - skipped} duplicate text, ${skipped} unusable).`);

  const counts = {};
  for (const q of questions) counts[q.category] = (counts[q.category] || 0) + 1;
  for (const [id, name] of Object.entries(categories)) {
    console.log(`     ${String(id).padStart(2)}  ${name.padEnd(40)} ${counts[id] || 0}`);
  }

  const previous = loadBank({ optional: true });
  if (previous) {
    if (sameQuestions(previous.questions, questions)) {
      console.log(`\nℹ️   No changes since the last build (${BANK_PATH} left as is).`);
      console.log(`🌐  OpenTDB requests: ${calls}`);
      return;
    }
    const drop = 1 - questions.length / previous.questions.length;
    if (drop > MAX_SHRINK && !force) {
      throw new Error(`The bank would shrink from ${previous.questions.length} to ${questions.length} ` +
                      `questions (${(drop * 100).toFixed(1)}%). Not writing; use --force if this is expected.`);
    }
  }

  writeBank({ categories, questions });
  console.log(`\n💾  Wrote ${questions.length} questions to ${BANK_PATH}`);
  console.log(`🌐  OpenTDB requests: ${calls}`);
}

main().catch(err => {
  console.error(`\n❌  ${err.message}`);
  process.exit(1);
});
