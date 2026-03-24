#!/usr/bin/env node
/**
 * Quizle – Question Generator (Groq – free tier)
 * Generates new daily quiz entries and appends them to questions.json
 *
 * Usage:
 *   GROQ_API_KEY=gsk_... node scripts/generate.js [--days=N]
 *
 * Get a free key at: https://console.groq.com
 * Default: generates 7 new days of questions.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const https = require('https');

// ── CONFIG ────────────────────────────────────────────────
const DAYS_TO_GENERATE = parseInt(
    process.argv.find(a => a.startsWith('--days='))?.split('=')[1] ?? '7',
    10
);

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

const QUESTIONS_FILE = path.join(__dirname, '..', 'questions.json');
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL = 'llama-3.3-70b-versatile';

if (!GROQ_API_KEY) {
    console.error('❌  GROQ_API_KEY environment variable is not set.');
    console.error('    Get a free key at: https://console.groq.com');
    process.exit(1);
}

// ── HELPERS ───────────────────────────────────────────────
function pickRandom(arr, n) {
    return [...arr].sort(() => Math.random() - 0.5).slice(0, n);
}

async function callGroq(prompt, retries = 3) {
    const body = JSON.stringify({
        model: GROQ_MODEL,
        messages: [
            { role: 'system', content: 'You are a trivia question writer. Always respond with valid JSON only, no markdown.' },
            { role: 'user', content: prompt },
        ],
        temperature: 0.9,
        response_format: { type: 'json_object' },
    });

    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'api.groq.com',
            path: '/openai/v1/chat/completions',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${GROQ_API_KEY}`,
                'Content-Length': Buffer.byteLength(body),
            },
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => { data += chunk; });
            res.on('end', async () => {
                try {
                    const parsed = JSON.parse(data);
                    if (parsed.error) {
                        const msg = parsed.error.message ?? 'Unknown error';
                        const code = parsed.error.code ?? '';
                        const isRateLimit = res.statusCode === 429 || code === 'rate_limit_exceeded';
                        if (isRateLimit && retries > 0) {
                            // Respect Retry-After header if present
                            const retryAfter = parseInt(res.headers['retry-after'] ?? '15', 10);
                            const wait = (retryAfter * 1000) + 1000;
                            console.log(`  ⏳  Rate limited — retrying in ${retryAfter + 1}s... (${retries} left)`);
                            await new Promise(r => setTimeout(r, wait));
                            return callGroq(prompt, retries - 1).then(resolve).catch(reject);
                        }
                        return reject(new Error(msg));
                    }
                    resolve(parsed.choices[0].message.content);
                } catch (e) { reject(e); }
            });
        });

        req.on('error', reject);
        req.write(body);
        req.end();
    });
}

async function generateDay(categories) {
    const categoryList = categories.map(c => `"${c.name}"`).join(', ');

    const prompt = `Generate a daily trivia quiz for Quizle.
The quiz has exactly 3 categories today: ${categoryList}.
For each category, create exactly 3 multiple-choice questions.

Rules:
- Each question must have exactly 4 options.
- "answer" is the zero-based index (0-3) of the correct option.
- Questions should be factual, clear, and varied in difficulty (easy, medium, hard).
- Avoid overly obvious questions.

Return ONLY valid JSON in this exact structure:
{
  "categories": [
    {
      "name": "Category Name",
      "emoji": "emoji",
      "questions": [
        { "q": "Question?", "options": ["A", "B", "C", "D"], "answer": 0 },
        { "q": "Question?", "options": ["A", "B", "C", "D"], "answer": 2 },
        { "q": "Question?", "options": ["A", "B", "C", "D"], "answer": 1 }
      ]
    }
  ]
}`;

    const text = await callGroq(prompt);
    const parsed = JSON.parse(text);

    // Ensure emojis match our master list
    parsed.categories = parsed.categories.map(cat => {
        const found = categories.find(c => c.name === cat.name);
        return { ...cat, emoji: found?.emoji ?? cat.emoji };
    });

    return parsed;
}

// ── MAIN ──────────────────────────────────────────────────
async function main() {
    console.log(`🎯  Generating ${DAYS_TO_GENERATE} new day(s) of questions…\n`);

    let existing = { days: [] };
    if (fs.existsSync(QUESTIONS_FILE)) {
        existing = JSON.parse(fs.readFileSync(QUESTIONS_FILE, 'utf8'));
    }

    const newDays = [];

    for (let i = 0; i < DAYS_TO_GENERATE; i++) {
        const selected = pickRandom(CATEGORIES, 3);
        console.log(`  Day ${i + 1}: ${selected.map(c => c.name).join(', ')}`);

        try {
            const day = await generateDay(selected);
            newDays.push(day);
            console.log(`  ✅  Day ${i + 1} generated.`);
        } catch (err) {
            console.error(`  ❌  Day ${i + 1} failed: ${err.message}`);
            process.exit(1);
        }

        // Small delay between requests
        if (i < DAYS_TO_GENERATE - 1) {
            await new Promise(r => setTimeout(r, 1500));
        }
    }

    existing.days = [...existing.days, ...newDays];
    fs.writeFileSync(QUESTIONS_FILE, JSON.stringify(existing, null, 2), 'utf8');

    console.log(`\n✨  Done! questions.json now has ${existing.days.length} days total.`);
}

main().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
