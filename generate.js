#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────
// generate.js  –  Quizle question generator (Google Gemini API)
//
// Usage:
//   node generate.js              # generates 7 days (default)
//   node generate.js --days 14   # generates 14 days
//
// Required env var:
//   GEMINI_API_KEY=your_key_here
//
// After running, commit and push:
//   git add questions.json && git commit -m "chore: add generated questions" && git push
// ─────────────────────────────────────────────────────────────────

const fs = require('fs');
const path = require('path');
const https = require('https');

const CATEGORIES = [
    { name: 'Geography', emoji: '🌍' },
    { name: 'History', emoji: '📜' },
    { name: 'Science', emoji: '🔬' },
    { name: 'Art & Culture', emoji: '🎨' },
    { name: 'Sports', emoji: '⚽' },
    { name: 'Movies', emoji: '🎬' },
    { name: 'Music', emoji: '🎵' },
    { name: 'TV & Series', emoji: '📺' },
    { name: 'Technology', emoji: '💻' },
    { name: 'General Knowledge', emoji: '🧠' },
    { name: 'Nature & Animals', emoji: '🦁' },
    { name: 'Food & Drinks', emoji: '🍕' },
    { name: 'Mythology', emoji: '⚡' },
    { name: 'Famous People', emoji: '🌟' },
];

const DAYS_TO_GENERATE = parseInt(
    (process.argv.find(a => a.startsWith('--days=')) || '').replace('--days=', '') ||
    (process.argv[process.argv.indexOf('--days') + 1]) ||
    '7',
    10
);

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
    console.error('❌  GEMINI_API_KEY environment variable is not set.');
    process.exit(1);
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

// ── Build the Gemini prompt ───────────────────────────────────────
function buildPrompt(categories, existingQuestions = []) {
    const blocklist = existingQuestions.length > 0
        ? `\nDO NOT use any of the following questions or questions very similar to them (these have already been used in previous days):\n${existingQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n`
        : '';

    return `Generate trivia quiz questions for a daily quiz app. I need exactly 3 categories, each with exactly 3 multiple-choice questions.

Categories for this day: ${categories.map(c => c.name).join(', ')}
${blocklist}
Rules:
- Each question must have exactly 4 answer options (A, B, C, D).
- The "answer" field is the 0-based index of the correct option.
- Questions must be factually accurate and verifiable.
- Vary difficulty: ~1 easy, 1 medium, 1 hard per category.
- Return ONLY valid JSON, no markdown, no explanation.

Return this exact JSON structure:
[
  {
    "name": "Category Name",
    "questions": [
      { "q": "Question text?", "options": ["A", "B", "C", "D"], "answer": 0 },
      { "q": "Question text?", "options": ["A", "B", "C", "D"], "answer": 2 },
      { "q": "Question text?", "options": ["A", "B", "C", "D"], "answer": 1 }
    ]
  },
  ...
]`;
}

// ── Call Gemini API ───────────────────────────────────────────────
function callGemini(prompt) {
    return new Promise((resolve, reject) => {
        const body = JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 8192, thinkingConfig: { thinkingBudget: 0 } }
        });

        const options = {
            hostname: 'generativelanguage.googleapis.com',
            path: `/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`,
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
        };

        const req = https.request(options, res => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
                    if (!text) {
                        const errMsg = json.error ? json.error.message : 'Unknown API format';
                        return reject(new Error(`API Error: ${errMsg} | Raw: ${JSON.stringify(json)}`));
                    }
                    resolve(text.trim());
                } catch (e) {
                    console.error('JSON Parse Error on payload. Dump:', data);
                    reject(e);
                }
            });
        });

        req.on('error', reject);
        req.write(body);
        req.end();
    });
}

// ── Parse Gemini response → day object ───────────────────────────
function parseResponse(text, categories) {
    // Strip markdown code fences if present
    const cleaned = text.replace(/^```(?:json)?\n?/m, '').replace(/\n?```$/m, '').trim();
    const parsed = JSON.parse(cleaned);

    return {
        categories: parsed.map((cat, i) => ({
            name: cat.name,
            emoji: categories.find(c => c.name === cat.name)?.emoji || categories[i]?.emoji || '❓',
            questions: cat.questions
        }))
    };
}

// ── Sleep helper ──────────────────────────────────────────────────
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ── Extract all existing question texts for deduplication ────────
function extractExistingQuestions(data) {
    const questions = [];
    for (const day of data.days || []) {
        for (const category of day.categories || []) {
            for (const q of category.questions || []) {
                if (q.q) questions.push(q.q);
            }
        }
    }
    return questions;
}

// ── Main ──────────────────────────────────────────────────────────
async function main() {
    console.log(`🧩  Quizle Question Generator`);
    console.log(`📅  Generating ${DAYS_TO_GENERATE} day(s)...\n`);

    const filePath = path.join(__dirname, 'questions.json');
    const existing = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const recentCats = [];

    // Build the blocklist once from the current file; grows as new days are added
    // Cap at 50 to keep prompt size reasonable (fewer tokens = less truncation risk)
    let usedQuestions = extractExistingQuestions(existing);
    if (usedQuestions.length > 50) {
        usedQuestions = usedQuestions.slice(-50);
    }
    console.log(`📋  Loaded ${usedQuestions.length} most recent questions into blocklist.\n`);

    for (let i = 0; i < DAYS_TO_GENERATE; i++) {
        const cats = pickCategories(recentCats.slice(-6));
        console.log(`  Day ${i + 1}: ${cats.map(c => `${c.emoji} ${c.name}`).join(' · ')}`);

        let success = false;
        for (let attempt = 1; attempt <= 5; attempt++) {
            try {
                const prompt = buildPrompt(cats, usedQuestions);
                const response = await callGemini(prompt);
                const dayObj = parseResponse(response, cats);
                existing.days.push(dayObj);
                recentCats.push(...cats.map(c => c.name));
                // Add newly generated questions to the blocklist for subsequent days in this run
                for (const cat of dayObj.categories) {
                    for (const q of cat.questions) {
                        if (q.q) usedQuestions.push(q.q);
                    }
                }
                console.log(`  ✅  Day ${i + 1} added (total: ${existing.days.length} days)\n`);
                success = true;
                break;
            } catch (err) {
                if (attempt < 5 && (err.message.includes('503') || err.message.includes('429') || err.message.includes('JSON') || err.message.includes('Unterminated') || err.message.includes('end of JSON'))) {
                    console.log(`    ⚠️  Misfire (${err.message}). Retrying... (Attempt ${attempt}/5)`);
                    await sleep(4000);
                } else {
                    console.error(`  ❌  Day ${i + 1} failed: ${err.message}`);
                    break;
                }
            }
        }
        if (!success) {
            console.error('  Skipping this day and continuing...\n');
        }

        // Respect Gemini free tier rate limit (15 RPM)
        if (i < DAYS_TO_GENERATE - 1) await sleep(4500);
    }

    fs.writeFileSync(filePath, JSON.stringify(existing, null, 4), 'utf-8');
    console.log(`\n✅  Done! questions.json now has ${existing.days.length} days.`);
    console.log(`\nNext steps:`);
    console.log(`  git add questions.json`);
    console.log(`  git commit -m "chore: add generated questions"`);
    console.log(`  git push`);
}

main().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
