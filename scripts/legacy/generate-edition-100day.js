#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// scripts/legacy/generate-edition-100day.js  –  Quizle 100-Day Edition Generator
//
// Fetches 1 question from ALL 14 categories via Open Trivia Database
// and writes (or replaces) the celebration day file in questions/2026-07-04.json.
//
// Usage:
//   node scripts/legacy/generate-edition-100day.js
//
// Target date: 2026-07-04.
// ─────────────────────────────────────────────────────────────────

'use strict';

const path  = require('path');
const https = require('https');
const {
  loadDailyQuizFiles,
  buildUsedQuestionsSet,
  writeDailyQuizFile,
} = require('../lib/questions-store');

const CELEBRATION_DATE = '2026-07-04';

// All 14 categories — one question is fetched per category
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

// ── Fisher-Yates shuffle ──────────────────────────────────────────
function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ── Decode base64 (OpenTDB returns base64-encoded text) ────────────
function decodeB64(str) {
  return Buffer.from(str, 'base64').toString('utf-8');
}

// ── Generic HTTPS GET → parsed JSON ──────────────────────────────
function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error(`JSON parse error: ${e.message}\nRaw: ${data.slice(0, 300)}`)); }
      });
    }).on('error', reject);
  });
}

// ── Fetch an OpenTDB session token ────────────────────────────────
async function fetchSessionToken() {
  const result = await httpsGet('https://opentdb.com/api_token.php?command=request');
  if (result.response_code !== 0) throw new Error(`Token request failed: code ${result.response_code}`);
  return result.token;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ── Fetch 1 unique question for a category ────────────────────────
// Retries up to 5 times to avoid questions already present in usedQs.
// callCount is a { n } object incremented each time the API is hit so
// the rate-limit delay can be applied consistently across all callers.
async function fetchOneQuestion(category, token, usedQs, callCount) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    if (callCount.n > 0) await sleep(5500);
    const difficulty = Math.random() < 0.5 ? 'easy' : 'medium';
    let url = `https://opentdb.com/api.php?amount=1&category=${category.id}&difficulty=${difficulty}&type=multiple&encode=base64`;
    if (token) url += `&token=${token}`;

    const result = await httpsGet(url);
    callCount.n++;

    if (result.response_code !== 0) {
      console.warn(`  ⚠️  OpenTDB code ${result.response_code} for ${category.name} (attempt ${attempt}/5)`);
      continue;
    }
    if (!result.results || !result.results.length) {
      console.warn(`  ⚠️  No results for ${category.name} (attempt ${attempt}/5)`);
      continue;
    }

    const q       = result.results[0];
    const correct = decodeB64(q.correct_answer);
    const options = shuffle([correct, ...q.incorrect_answers.map(decodeB64)]);
    const text    = decodeB64(q.question);

    if (usedQs.has(text.trim().toLowerCase())) {
      console.log(`  ♻️  Duplicate for ${category.name}, retrying (attempt ${attempt}/5)…`);
      continue;
    }

    usedQs.add(text.trim().toLowerCase());
    return { q: text, options, answer: options.indexOf(correct) };
  }
  throw new Error(`Could not fetch a unique question for "${category.name}" after 5 attempts`);
}

// ── Main ──────────────────────────────────────────────────────────
async function main() {
  console.log('🎉  Quizle 100-Day Edition Generator');
  console.log(`📅  Target date: ${CELEBRATION_DATE}\n`);

  const questionsDir = path.join(__dirname, '..', '..', 'questions');
  const existingDays = loadDailyQuizFiles(questionsDir);

  const usedQs = buildUsedQuestionsSet(existingDays);
  console.log(`📋  ${usedQs.size} existing questions loaded across ${existingDays.length} day(s) for deduplication.\n`);

  let token = null;
  try {
    token = await fetchSessionToken();
    console.log('🎫  Session token obtained.\n');
  } catch (err) {
    console.warn(`⚠️  Could not obtain session token (${err.message}). Proceeding without one.\n`);
  }

  const callCount  = { n: 0 };
  const categories = [];

  for (const cat of CATEGORIES) {
    process.stdout.write(`  Fetching: ${cat.emoji} ${cat.name}…`);
    try {
      const q = await fetchOneQuestion(cat, token, usedQs, callCount);
      categories.push({ name: cat.name, emoji: cat.emoji, questions: [q] });
      console.log(' ✅');
    } catch (err) {
      console.log(` ❌  ${err.message}`);
    }
  }

  const celebrationEntry = { date: CELEBRATION_DATE, categories };
  writeDailyQuizFile(questionsDir, celebrationEntry);

  console.log(`\n✅  Done! questions/${CELEBRATION_DATE}.json updated.`);
  console.log(`    Celebration day has ${categories.length} categories × 1 question each.`);
  console.log('\nNext steps:');
  console.log(`  git add questions/${CELEBRATION_DATE}.json`);
  console.log('  git commit -m "feat: add 100-day celebration questions"');
  console.log('  git push');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
