#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// generate-opentdb.js  –  Quizle question generator (Open Trivia Database)
//
// Usage:
//   node generate-opentdb.js              # generates 7 days (default)
//   node generate-opentdb.js --days 14   # generates 14 days
//
// No API key required – uses opentdb.com (completely free, no auth needed)
//
// After running, commit and push:
//   git add questions.json && git commit -m "chore: add generated questions" && git push
// ─────────────────────────────────────────────────────────────────

const fs   = require('fs');
const path = require('path');
const https = require('https');

// ── Category map: display name + emoji + OpenTDB category ID ──────
// "Food & Drinks" has no OpenTDB equivalent → replaced with "Video Games"
// "Nature & Animals" simplified to "Animals" to match OpenTDB's Animals category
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

// ── Anchor: day index 0 = 2026-03-22 ─────────────────────────────
const ANCHOR_DATE = new Date(Date.UTC(2026, 2, 22)); // months are 0-indexed

// Return "YYYY-MM-DD" for a given day index relative to the anchor
function indexToDate(index) {
    const d = new Date(ANCHOR_DATE.getTime() + index * 86_400_000);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
}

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
// Session tokens prevent duplicate questions across this run (valid 6h).
async function fetchSessionToken() {
    const result = await httpsGet('https://opentdb.com/api_token.php?command=request');
    if (result.response_code !== 0) throw new Error(`Token request failed: code ${result.response_code}`);
    return result.token;
}

// ── Reset a session token when its pool is exhausted ─────────────
// Accepts a tokenRef object { value } and mutates it so all callers
// automatically see the refreshed token without needing a return value.
async function resetSessionToken(tokenRef) {
    const result = await httpsGet(`https://opentdb.com/api_token.php?command=reset&token=${tokenRef.value}`);
    if (result.response_code !== 0) throw new Error(`Token reset failed: code ${result.response_code}`);
    console.log('    🔄  Session token reset (pool exhausted — questions may repeat).');
    // token string stays the same after a reset; the server just clears its memory
}

// ── Fetch a single question for one category with a given difficulty ─
// Uses base64 encoding to sidestep HTML entity issues entirely.
// type=multiple ensures no True/False questions are returned.
// tokenRef is a { value: string|null } object so callers see token resets.
async function fetchOneQuestion(category, tokenRef) {
    const difficulty = Math.random() < 0.5 ? 'easy' : 'medium';
    let url = `https://opentdb.com/api.php?amount=1&category=${category.id}&difficulty=${difficulty}&type=multiple&encode=base64`;
    if (tokenRef.value) url += `&token=${tokenRef.value}`;

    const result = await httpsGet(url);

    // Code 4: session token has returned all possible questions → reset and retry once
    if (result.response_code === 4 && tokenRef.value) {
        await resetSessionToken(tokenRef); // mutates tokenRef.value in place
        await sleep(5500);
        return fetchOneQuestion(category, tokenRef);
    }

    if (result.response_code === 1) {
        throw new Error(`Not enough questions in OpenTDB for category "${category.name}" (id: ${category.id})`);
    }
    if (result.response_code !== 0) {
        throw new Error(`OpenTDB error for "${category.name}": response_code ${result.response_code}`);
    }
    if (!result.results || result.results.length < 1) {
        throw new Error(`No question returned for "${category.name}"`);
    }

    const q = result.results[0];
    const correct = decodeB64(q.correct_answer);
    const incorrects = q.incorrect_answers.map(decodeB64);
    const options = shuffle([correct, ...incorrects]);
    const answer  = options.indexOf(correct);

    return { q: decodeB64(q.question), options, answer };
}

// ── Fetch 3 questions for one category, deduplicating against usedQs ─
async function fetchQuestions(category, tokenRef, totalApiCallsRef, usedQs) {
    const questions = [];
    for (let i = 0; i < 3; i++) {
        let q = null;
        for (let dedupAttempt = 1; dedupAttempt <= 5; dedupAttempt++) {
            // Respect OpenTDB rate limit between every individual API call
            if (totalApiCallsRef.count > 0) await sleep(5500);
            const candidate = await fetchOneQuestion(category, tokenRef);
            totalApiCallsRef.count++;
            const key = candidate.q.trim().toLowerCase();
            if (!usedQs.has(key)) {
                usedQs.add(key); // mark as used immediately
                q = candidate;
                break;
            }
            console.log(`    ♻️  Duplicate detected, retrying (attempt ${dedupAttempt}/5): "${candidate.q.slice(0, 60)}…"`);
        }
        if (q) {
            questions.push(q);
        } else {
            console.warn(`    ⚠️  Could not find a non-duplicate question for "${category.name}" after 5 attempts — using last candidate.`);
            // Fetch one more time without the dedup guard (better than crashing or short-circuiting)
            if (totalApiCallsRef.count > 0) await sleep(5500);
            const fallback = await fetchOneQuestion(category, tokenRef);
            totalApiCallsRef.count++;
            usedQs.add(fallback.q.trim().toLowerCase()); // ← Bug 2 fix: track fallback too
            questions.push(fallback);
        }
    }
    return questions;
}


// ── Sleep helper ──────────────────────────────────────────────────
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ── Build a set of all question texts already in questions.json ──
function buildUsedQuestionsSet(data) {
    const used = new Set();
    for (const day of data.days || []) {
        for (const cat of day.categories || []) {
            for (const q of cat.questions || []) {
                if (q.q) used.add(q.q.trim().toLowerCase());
            }
        }
    }
    return used;
}

// ── Main ──────────────────────────────────────────────────────────
async function main() {
    console.log('🧩  Quizle Question Generator (OpenTDB)');
    console.log(`📅  Generating ${DAYS_TO_GENERATE} day(s)...\n`);

    // Obtain a session token to avoid duplicate questions within this run.
    // Stored as a ref object { value } so that resetSessionToken() can mutate
    // it in place and all callers automatically see the updated value (Bug 1 fix).
    const tokenRef = { value: null };
    try {
        tokenRef.value = await fetchSessionToken();
        console.log('🎫  Session token obtained.\n');
    } catch (err) {
        console.warn(`⚠️  Could not obtain session token (${err.message}). Proceeding without one.\n`);
    }

    const filePath = path.join(__dirname, 'questions.json');
    const existing = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

    // Build a cross-run deduplication set from all questions already in the file
    const usedQs = buildUsedQuestionsSet(existing);
    console.log(`📋  Loaded ${usedQs.size} existing questions into deduplication set.\n`);

    const recentCats = [];
    const totalApiCallsRef = { count: 0 };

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
                    // Increment even on failure so the next retry respects the rate limit.
                    // fetchQuestions increments for successful calls; on a throw it may not
                    // have reached that line, so we ensure at least one count here.
                    totalApiCallsRef.count++;
                    console.warn(`    ⚠️  ${cat.name} attempt ${attempt}/3 failed: ${err.message}`);
                }
            }

            if (!success) {
                console.error(`    ❌  Skipping "${cat.name}" after 3 failed attempts.`);
            }
        }

        if (dayCategories.length > 0) {
            const dayDate = indexToDate(existing.days.length); // index = current length before push
            existing.days.push({ date: dayDate, categories: dayCategories });
            recentCats.push(...cats.map(c => c.name));
            console.log(`  ✅  Day ${i + 1} (${dayDate}) added (total: ${existing.days.length} days)\n`);
        } else {
            console.error(`  ❌  Day ${i + 1} had no successful categories — skipped.\n`);
        }
    }

    fs.writeFileSync(filePath, JSON.stringify(existing, null, 4), 'utf-8');
    console.log(`\n✅  Done! questions.json now has ${existing.days.length} days.`);
    console.log('\nNext steps:');
    console.log('  git add questions.json');
    console.log('  git commit -m "chore: add generated questions"');
    console.log('  git push');
}

main().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
