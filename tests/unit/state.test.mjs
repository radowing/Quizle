import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAnswersFromScore, countCorrect, countAnswered } from '../../js/state.js';

const T = true, F = false;

test('buildAnswersFromScore fills correct answers from the front', () => {
  assert.deepEqual(buildAnswersFromScore(7), [[T, T, T], [T, T, T], [T, F, F]]);
  assert.deepEqual(buildAnswersFromScore(0), [[F, F, F], [F, F, F], [F, F, F]]);
  assert.deepEqual(buildAnswersFromScore(9), [[T, T, T], [T, T, T], [T, T, T]]);
});

test('buildAnswersFromScore clamps and handles other sizes', () => {
  assert.deepEqual(buildAnswersFromScore(12), buildAnswersFromScore(9));
  assert.deepEqual(buildAnswersFromScore(-3), buildAnswersFromScore(0));
  assert.deepEqual(buildAnswersFromScore(null), buildAnswersFromScore(0));
  assert.deepEqual(buildAnswersFromScore(3, 14, 1).flat().filter(Boolean).length, 3);
  assert.deepEqual(buildAnswersFromScore(3, 0, 0), buildAnswersFromScore(3, 3, 3)); // falls back to 3 × 3
});

test('countCorrect and countAnswered', () => {
  const answers = [[T, F, T], [T], []];
  assert.equal(countCorrect(answers), 3);
  assert.equal(countAnswered(answers), 4);
  assert.equal(countCorrect([]), 0);
});
