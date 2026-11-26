#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// scripts/generate-opentdb.js  –  Quizle question generator
// Source: Open Trivia Database (opentdb.com) — no API key required
//
// Usage:
//   node scripts/generate-opentdb.js              # generates 7 days (default)
//   node scripts/generate-opentdb.js --days 14   # generates 14 days
//
// After running, commit and push:
//   git add questions/ && git commit -m "chore: add generated questions" && git push
// ─────────────────────────────────────────────────────────────────

const path  = require('path');
const https = require('https');
const {
  addDaysToDateStr,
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

const DAYS_TO_GENERATE = parseInt(
  (process.argv.find(a => a.startsWith('--days=')) || '').replace('--days=', '') ||
  (process.argv[process.argv.indexOf('--days') + 1]) ||
  '7',
  10
);

// ── Default start date if questions/ is empty ───────────────────
const DEFAULT_START_DATE = '2026-03-22';

// ── Fisher-Yates shuffle ──────────────────────────────────────────
function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ── Decode base64 string (OpenTDB returns base64-encoded text) ────
function decodeB64(str) {
  return Buffer.from(str, 'base64').toString('utf-8');
}

// ── Pick 3 random categories for a day ───────────────────────────
// Avoids repeating any category used in the last 6 days.
function pickCategories(usedRecently = []) {
  const available = CATEGORIES.filter(c => !usedRecently.includes(c.name));
  const pool = available.length >= 3 ? available : CATEGORIES;
  const picked = [];
  while (picked.length < 3) {
    const idx = Math.floor(Math.random() * pool.length);
    if (!picked.find(p => p.name === pool[idx].name)) {
      picked.push(pool[idx]);
    }
  }
  return picked;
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

// ── Fetch a new OpenTDB session token ────────────────────────────
// Session tokens prevent duplicate questions within a single run (valid 6h).
async function fetchSessionToken() {
  const result = await httpsGet('https://opentdb.com/api_token.php?command=request');
  if (result.response_code !== 0) throw new Error(`Token request failed: code ${result.response_code}`);
  return result.token;
}

// ── Reset a session token when its question pool is exhausted ─────
// Accepts a tokenRef object { value } and mutates it so all callers
// automatically see the refreshed token without needing a return value.
async function resetSessionToken(tokenRef) {
  const result = await httpsGet(`https://opentdb.com/api_token.php?command=reset&token=${tokenRef.value}`);
  if (result.response_code !== 0) throw new Error(`Token reset failed: code ${result.response_code}`);
  console.log('    🔄  Session token reset (pool exhausted — questions may repeat).');
  // The token string stays the same after a reset; the server clears its memory
}

// ── Sleep helper ──────────────────────────────────────────────────
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ── Fetch a single question for one category ─────────────────────
// Uses base64 encoding to sidestep HTML entity issues.
// type=multiple ensures no True/False questions are returned.
// tokenRef is a { value } object so callers see token resets automatically.
async function fetchOneQuestion(category, tokenRef) {
  const difficulty = Math.random() < 0.5 ? 'easy' : 'medium';
  let url = `https://opentdb.com/api.php?amount=1&category=${category.id}&difficulty=${difficulty}&type=multiple&encode=base64`;
  if (tokenRef.value) url += `&token=${tokenRef.value}`;

  const result = await httpsGet(url);

  // Code 4: session token exhausted → reset and retry once
  if (result.response_code === 4 && tokenRef.value) {
    await resetSessionToken(tokenRef); // mutates tokenRef.value in place
    await sleep(5500);
    return fetchOneQuestion(category, tokenRef);
  }

  if (result.response_code === 1)
    throw new Error(`Not enough questions in OpenTDB for category "${category.name}" (id: ${category.id})`);
  if (result.response_code !== 0)
    throw new Error(`OpenTDB error for "${category.name}": response_code ${result.response_code}`);
  if (!result.results || result.results.length < 1)
    throw new Error(`No question returned for "${category.name}"`);

  const q       = result.results[0];
  const correct = decodeB64(q.correct_answer);
  const options = shuffle([correct, ...q.incorrect_answers.map(decodeB64)]);
  return { q: decodeB64(q.question), options, answer: options.indexOf(correct) };
}

// ── Fetch 3 questions for one category, skipping duplicates ──────
async function fetchQuestions(category, tokenRef, totalApiCallsRef, usedQs) {
  const questions = [];
  for (let i = 0; i < 3; i++) {
    let q = null;
    for (let attempt = 1; attempt <= 30; attempt++) {
      // Respect OpenTDB rate limit between every individual API call
      if (totalApiCallsRef.count > 0) await sleep(5500);
      const candidate = await fetchOneQuestion(category, tokenRef);
      totalApiCallsRef.count++;
      const key = candidate.q.trim().toLowerCase();
      if (!usedQs.has(key)) {
        usedQs.add(key); // mark as used so later categories in this run skip it
        q = candidate;
        break;
      }
      console.log(`    ♻️  Duplicate detected, retrying (attempt ${attempt}/30): "${candidate.q.slice(0, 60)}…"`);
    }
    if (q) {
      questions.push(q);
    } else {
      console.warn(`    ⚠️  Could not find a unique question for "${category.name}" after 30 attempts — using last candidate.`);
      // Fetch once more without the duplicate guard; better than short-circuiting
      if (totalApiCallsRef.count > 0) await sleep(5500);
      const fallback = await fetchOneQuestion(category, tokenRef);
      totalApiCallsRef.count++;
      usedQs.add(fallback.q.trim().toLowerCase()); // track fallback to avoid future collisions
      questions.push(fallback);
    }
  }
  return questions;
}

// ── Main ──────────────────────────────────────────────────────────
async function main() {
  console.log('🧩  Quizle Question Generator (OpenTDB)');
  console.log(`📅  Generating ${DAYS_TO_GENERATE} day(s)...\n`);

  // Session token prevents duplicate questions within this run (valid 6 h).
  // Stored as { value } so resetSessionToken() can mutate it in place and all
  // callers automatically see the updated token.
  const tokenRef = { value: null };
  try {
    tokenRef.value = await fetchSessionToken();
    console.log('🎫  Session token obtained.\n');
  } catch (err) {
    console.warn(`⚠️  Could not obtain session token (${err.message}). Proceeding without one.\n`);
  }

  const questionsDir = path.join(__dirname, '..', 'questions');
  const existingDays = loadDailyQuizFiles(questionsDir);

  // Cross-run deduplication: load all questions already in questions/*.json
  const usedQs = buildUsedQuestionsSet(existingDays);
  console.log(`📋  Loaded ${usedQs.size} existing questions across ${existingDays.length} day(s).\n`);

  // Seed recent categories from the last 2 days so weekly batches don't immediately repeat
  const recentCats = existingDays
    .slice(-2)
    .flatMap(d => (d.categories || []).map(c => c.name));
  let nextDate = existingDays.length > 0
    ? addDaysToDateStr(existingDays[existingDays.length - 1].date, 1)
    : DEFAULT_START_DATE;

  const totalApiCallsRef = { count: 0 };
  let addedCount = 0;

  for (let i = 0; i < DAYS_TO_GENERATE; i++) {
    const cats = pickCategories(recentCats.slice(-6));
    console.log(`  Day ${i + 1}: ${cats.map(c => `${c.emoji} ${c.name}`).join(' · ')}`);

    const dayCategories = [];

    for (const cat of cats) {
      let success = false;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const questions = await fetchQuestions(cat, tokenRef, totalApiCallsRef, usedQs);
          dayCategories.push({ name: cat.name, emoji: cat.emoji, questions });
          console.log(`    ✅  ${cat.emoji} ${cat.name}`);
          success = true;
          break;
        } catch (err) {
          // Ensure the rate-limit counter advances even on failure, so the next
          // retry still waits the required interval before hitting the API.
          totalApiCallsRef.count++;
          console.warn(`    ⚠️  ${cat.name} attempt ${attempt}/3 failed: ${err.message}`);
        }
      }
      if (!success) {
        console.error(`    ❌  Skipping "${cat.name}" after 3 failed attempts.`);
      }
    }

    if (dayCategories.length > 0) {
      const dayDate = nextDate;
      nextDate = addDaysToDateStr(nextDate, 1);
      writeDailyQuizFile(questionsDir, { date: dayDate, categories: dayCategories });
      recentCats.push(...cats.map(c => c.name));
      addedCount++;
      console.log(`  ✅  Day ${i + 1} (${dayDate}) written (total: ${existingDays.length + addedCount} days)\n`);
    } else {
      console.error(`  ❌  Day ${i + 1} had no successful categories — skipped.\n`);
    }
  }

  console.log(`\n✅  Done! Added ${addedCount} day file(s) under questions/ (total: ${existingDays.length + addedCount} days).`);
  console.log('\nNext steps:');
  console.log('  git add questions/');
  console.log('  git commit -m "chore: add generated questions"');
  console.log('  git push');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
