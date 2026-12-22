import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStreak, visibleStreak } from '../../js/streak.js';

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
