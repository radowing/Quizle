import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStreak, mergeStreaks, visibleStreak } from '../../js/streak.js';

test('nextStreak starts at 1 without a previous day', () => {
  assert.equal(nextStreak(0, null, '2026-03-10'), 1);
  assert.equal(nextStreak(7, null, '2026-03-10'), 1);
});

test('nextStreak grows the day after, keeps on the same day, resets after a gap', () => {
  assert.equal(nextStreak(4, '2026-03-09', '2026-03-10'), 5);
  assert.equal(nextStreak(4, '2026-03-10', '2026-03-10'), 4);
  assert.equal(nextStreak(4, '2026-03-08', '2026-03-10'), 1);
  assert.equal(nextStreak(4, '2026-02-28', '2026-03-01'), 5);
  assert.equal(nextStreak(4, '2026-03-11', '2026-03-10'), 4); // stored day in the future: unchanged
});

test('visibleStreak drops to 0 once a whole day is missed', () => {
  assert.equal(visibleStreak(4, '2026-03-10', '2026-03-10'), 4);
  assert.equal(visibleStreak(4, '2026-03-09', '2026-03-10'), 4);
  assert.equal(visibleStreak(4, '2026-03-08', '2026-03-10'), 0);
  assert.equal(visibleStreak(4, null, '2026-03-10'), 0);
});

test('mergeStreaks takes the later day, and the longer streak that explains it', () => {
  const at = (streak, streak_last) => ({ streak, streak_last });
  // The database is up to date, or ahead
  assert.deepEqual(mergeStreaks(at(5, '2026-03-09'), at(3, '2026-03-09')), at(5, '2026-03-09'));
  assert.deepEqual(mergeStreaks(at(5, '2026-03-09'), at(9, '2026-03-01')), at(5, '2026-03-09'));
  assert.deepEqual(mergeStreaks(at(5, '2026-03-09'), at(0, null)), at(5, '2026-03-09'));
  // This device finished one day, then two, that the database never heard of
  assert.deepEqual(mergeStreaks(at(5, '2026-03-08'), at(6, '2026-03-09')), at(6, '2026-03-09'));
  assert.deepEqual(mergeStreaks(at(5, '2026-03-08'), at(7, '2026-03-10')), at(7, '2026-03-10'));
  // The streak was built on another device: today continues that one
  assert.deepEqual(mergeStreaks(at(10, '2026-03-09'), at(1, '2026-03-10')), at(11, '2026-03-10'));
  // A new account
  assert.deepEqual(mergeStreaks(at(0, null), at(10, '2026-03-10')), at(10, '2026-03-10'));
});
