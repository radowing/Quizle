import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { makeTtaBankQuestion, questionId } = require('../../scripts/lib/bank.js');
const { categoryOf, ttaCategoryOf } = require('../../scripts/lib/categories.js');
const { harvest, makeClient } = require('../../scripts/build-bank-tta.js');

const ttaQuestion = (id, over = {}) => ({
  id, type: 'text_choice', category: 'science', difficulty: 'easy', tags: ['category:science'],
  question: { text: `Question number ${id}?` }, correctAnswer: `Right ${id}`,
  incorrectAnswers: [`Wrong a ${id}`, `Wrong b ${id}`, `Wrong c ${id}`],
  ...over,
});

test('makeTtaBankQuestion keeps the text, answers, id and tags', () => {
  const q = makeTtaBankQuestion(ttaQuestion('abc', { tags: ['b', 'a', 'a'] }));
  assert.deepEqual(q, {
    id: questionId('Question number abc?'), ttaId: 'abc', category: 'science', tags: ['a', 'b'],
    difficulty: 'easy', q: 'Question number abc?', correct: 'Right abc',
    incorrect: ['Wrong a abc', 'Wrong b abc', 'Wrong c abc'],
  });
});

test('makeTtaBankQuestion refuses image questions, repeated options and odd difficulties', () => {
  assert.equal(makeTtaBankQuestion(ttaQuestion('1', { type: 'image_choice' })), null);
  assert.equal(makeTtaBankQuestion(ttaQuestion('2', { incorrectAnswers: ['Right 2', 'x', 'y'] })), null);
  assert.equal(makeTtaBankQuestion(ttaQuestion('3', { difficulty: 'expert' })), null);
  assert.equal(makeTtaBankQuestion(ttaQuestion('4', { question: { text: '' } })), null);
});

test('The Trivia API questions are sorted into Quizle categories by category and tags', () => {
  const tta = (category, tags = []) => ({ source: 'tta', category, tags });
  assert.equal(ttaCategoryOf(tta('film_and_tv', ['topic:film'])), 'Movies');
  assert.equal(ttaCategoryOf(tta('film_and_tv', ['topic:television'])), 'TV & Series');
  assert.equal(ttaCategoryOf(tta('science', ['science:computing'])), 'Technology');
  assert.equal(ttaCategoryOf(tta('society_and_culture', ['topic:video-games'])), 'Video Games');
  // Mythology and Animals stay retired: they feed Art & Culture and Science
  assert.equal(categoryOf(tta('history', ['topic:greek-mythology'])), 'Art & Culture');
  assert.equal(categoryOf(tta('geography', ['animal:big-cats'])), 'Science');
  assert.equal(categoryOf(tta('society_and_culture')), 'Art & Culture');
  assert.equal(categoryOf(tta('food_and_drink', ['animal:fish'])), 'Food & Drink'); // not Science
  // OpenTDB ids go to the active category that lists them
  assert.equal(categoryOf({ source: 'opentdb', category: 20 }), 'Art & Culture');
  assert.equal(categoryOf({ source: 'opentdb', category: 27 }), 'Science');
  assert.equal(categoryOf({ source: 'opentdb', category: 16 }), null);
});

// A fake API: each category/difficulty has a fixed pool; /v2/questions
// returns picks from it, the same "random" ones every run, /count says how many it has (plus `hidden`
// ones that random draws never return).
function fakeApi(pools, { hidden = 0 } = {}) {
  const calls = [];
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const fetchImpl = async url => {
    const u = new URL(url);
    calls.push(u.pathname);
    const key = `${u.searchParams.get('categories')}/${u.searchParams.get('difficulties')}`;
    const pool = pools[key] || [];
    const body = u.pathname.endsWith('/count')
      ? { count: pool.length + (pool.length ? hidden : 0) }
      : Array.from({ length: Math.min(50, pool.length) }, () => pool[Math.floor(random() * pool.length)]);
    return { ok: true, status: 200, headers: new Headers(), json: async () => body };
  };
  return { fetchImpl, calls };
}

const quiet = { log() {}, warn() {} };

test('harvest collects every question, then skips buckets whose count is unchanged', async () => {
  const science = Array.from({ length: 120 }, (_, i) => ttaQuestion(`s${i}`));
  const music = Array.from({ length: 30 }, (_, i) => ttaQuestion(`m${i}`, { category: 'music', difficulty: 'hard' }));
  // Same text as s0 under another id: kept once, the other is skipped
  music.push(ttaQuestion('dup', { category: 'music', difficulty: 'hard', question: { text: 'Question number s0?' } }));
  const api = fakeApi({ 'science/easy': science, 'music/hard': music }, { hidden: 2 });

  const first = await harvest(makeClient({ fetchImpl: api.fetchImpl, gapMs: 0, log: quiet }), null, { log: quiet });
  assert.equal(first.questions.length, 150);
  // Whichever came first is kept (music is fetched before science)
  assert.equal(first.skipped.length, 1);
  assert.ok(['dup', 's0'].includes(first.skipped[0].ttaId));
  assert.equal(first.apiCounts['science/easy'], 122); // finished even though 2 are never served
  assert.ok(first.report.every(r => r.complete));

  // Second run, nothing changed: only the 30 count requests
  api.calls.length = 0;
  const bank = { questions: first.questions, skipped: first.skipped, apiCounts: first.apiCounts };
  const second = await harvest(makeClient({ fetchImpl: api.fetchImpl, gapMs: 0, log: quiet }), bank, { log: quiet });
  assert.equal(second.questions.length, 150);
  assert.equal(api.calls.filter(p => !p.endsWith('/count')).length, 0);
  assert.equal(api.calls.length, 30);

  // New questions in one bucket: only that bucket is fetched again
  science.push(ttaQuestion('new1'), ttaQuestion('new2'));
  api.calls.length = 0;
  const third = await harvest(makeClient({ fetchImpl: api.fetchImpl, gapMs: 0, log: quiet }), { ...bank, apiCounts: second.apiCounts }, { log: quiet });
  assert.equal(third.questions.length, 152);
  assert.ok(api.calls.some(p => p === '/v2/questions'));
});

test('harvest stops at the request cap and leaves the bucket unfinished', async () => {
  const science = Array.from({ length: 500 }, (_, i) => ttaQuestion(`s${i}`));
  const api = fakeApi({ 'science/easy': science });
  const r = await harvest(makeClient({ fetchImpl: api.fetchImpl, gapMs: 0, log: quiet }), null, { maxRequests: 3, log: quiet });
  assert.ok(r.questions.length <= 150);
  assert.equal(r.budgetLeft, 0);
  assert.equal(r.apiCounts['science/easy'], undefined);
});
