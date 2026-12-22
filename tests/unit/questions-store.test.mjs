import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const store = require('../../scripts/lib/questions-store.js');

test('normalizeQuestionText ignores case, accents, punctuation and spacing', () => {
  assert.equal(store.normalizeQuestionText('What is the fastest  land animal?'), 'what is the fastest land animal');
  assert.equal(store.normalizeQuestionText('Who painted "Guernica"?'), store.normalizeQuestionText('who painted guernica'));
  assert.equal(store.normalizeQuestionText('Café Müller'), 'cafe muller');
  assert.equal(store.normalizeQuestionText(null), '');
});

test('date helpers match the app', () => {
  assert.equal(store.addDaysToDateStr('2026-12-31', 1), '2027-01-01');
  assert.equal(store.getTodayInAppTimezone(new Date('2026-03-10T22:30:00Z')), '2026-03-11');
});

test('daily files: write and load in date order', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quizle-'));
  const day = (date, q) => ({ date, categories: [{ name: 'Music', emoji: '🎵', questions: [{ q, options: ['a', 'b', 'c', 'd'], answer: 0 }] }] });
  store.writeDailyQuizFile(dir, day('2026-03-11', 'Second?'));
  store.writeDailyQuizFile(dir, day('2026-03-10', 'First?'));
  fs.writeFileSync(path.join(dir, 'notes.json'), '{}');

  const days = store.loadDailyQuizFiles(dir);
  assert.deepEqual(days.map(d => d.date), ['2026-03-10', '2026-03-11']);
  assert.deepEqual(days.flatMap(d => d.categories.flatMap(c => c.questions.map(q => q.q))), ['First?', 'Second?']);
  assert.deepEqual(store.loadDailyQuizFiles(path.join(dir, 'missing')), []);
  fs.rmSync(dir, { recursive: true });
});
