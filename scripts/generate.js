#!/usr/bin/env node
/**
 * Quizle – Question Generator
 * Uses OpenAI API to generate new daily quiz entries and appends them to questions.json
 *
 * Usage:
 *   OPENAI_API_KEY=sk-... node scripts/generate.js [--days N]
 *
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
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

if (!OPENAI_API_KEY) {
    console.error('❌  OPENAI_API_KEY environment variable is not set.');
    process.exit(1);
}

// ── HELPERS ───────────────────────────────────────────────
function pickRandom(arr, n) {
    const copy = [...arr].sort(() => Math.random() - 0.5);
    return copy.slice(0, n);
}

function callOpenAI(messages) {
    return new Promise((resolve, reject) => {
        const body = JSON.stringify({
            model: 'gpt-4o-mini',
            messages,
            temperature: 0.9,
            response_format: { type: 'json_object' },
        });

        const options = {
            hostname: 'api.openai.com',
            path: '/v1/chat/completions',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${OPENAI_API_KEY}`,
                'Content-Length': Buffer.byteLength(body),
            },
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => { data += chunk; });
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(data);
                    if (parsed.error) return reject(new Error(parsed.error.message));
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
    const categoryList = categories
        .map(c => `"${c.name}"`)
        .join(', ');

    const prompt = `Generate a daily trivia quiz for Quizle. 
The quiz has exactly 3 categories today: ${categoryList}.
For each category, create exactly 3 multiple-choice questions.

Rules:
- Each question must have exactly 4 options labeled 0-3.
- "answer" is the index (0-3) of the correct option.
- Questions should be factual, clear, and varied in difficulty.
- Do NOT repeat questions that are too obvious (e.g. "What color is the sky?").
- Mix easy, medium, and hard questions within each category.

Return ONLY valid JSON in this exact structure:
{
  "categories": [
    {
      "name": "Category Name",
      "emoji": "emoji",
      "questions": [
        { "q": "Question text?", "options": ["A", "B", "C", "D"], "answer": 0 },
        { "q": "Question text?", "options": ["A", "B", "C", "D"], "answer": 2 },
        { "q": "Question text?", "options": ["A", "B", "C", "D"], "answer": 1 }
      ]
    }
  ]
}`;

    const content = await callOpenAI([
        { role: 'system', content: 'You are a trivia question writer. Always respond with valid JSON only.' },
        { role: 'user', content: prompt },
    ]);

    const parsed = JSON.parse(content);

    // Attach correct emojis from our master list
    parsed.categories = parsed.categories.map(cat => {
        const found = categories.find(c => c.name === cat.name);
        return { ...cat, emoji: found?.emoji ?? cat.emoji };
    });

    return parsed;
}

// ── MAIN ──────────────────────────────────────────────────
async function main() {
    console.log(`🎯  Generating ${DAYS_TO_GENERATE} new day(s) of questions…\n`);

    // Load existing data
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

        // Small delay to respect rate limits
        if (i < DAYS_TO_GENERATE - 1) {
            await new Promise(r => setTimeout(r, 1000));
        }
    }

    // Append new days
    existing.days = [...existing.days, ...newDays];
    fs.writeFileSync(QUESTIONS_FILE, JSON.stringify(existing, null, 2), 'utf8');

    console.log(`\n✨  Done! questions.json now has ${existing.days.length} days total.`);
}

main().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
