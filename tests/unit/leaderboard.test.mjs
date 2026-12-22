import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sumScoresByUser, rankRows, topUsernames, computePastWeeks } from '../../js/leaderboard.js';

const row = (id, name, score) => ({ user_id: id, score, users: { id, username: name } });

test('sumScoresByUser totals per user, highest first, skipping rows without a user', () => {
  const totals = sumScoresByUser([row(1, 'ann', 5), row(2, 'bob', 9), row(1, 'ann', 6), { user_id: 3, score: 9, users: null }]);
  assert.deepEqual(totals, [{ id: 1, username: 'ann', total: 11 }, { id: 2, username: 'bob', total: 9 }]);
  assert.deepEqual(sumScoresByUser(null), []);
});

test('rankRows gives ties the same rank and skips after them', () => {
  const ranked = rankRows([{ s: 9 }, { s: 9 }, { s: 7 }, { s: 5 }, { s: 5 }], 's');
  assert.deepEqual(ranked.map(r => r.rank), [1, 1, 3, 4, 4]);
});

test('topUsernames returns every user tied for first', () => {
  assert.deepEqual(topUsernames([{ username: 'a', total: 9 }, { username: 'b', total: 9 }, { username: 'c', total: 2 }]), ['a', 'b']);
  assert.deepEqual(topUsernames([]), []);
});

test('computePastWeeks lists full weeks before the current one', () => {
  assert.deepEqual(computePastWeeks('2026-03-11', '2026-03-23'), [
    { weekNum: 1, monday: '2026-03-09', sunday: '2026-03-15' },
    { weekNum: 2, monday: '2026-03-16', sunday: '2026-03-22' },
  ]);
  assert.deepEqual(computePastWeeks('2026-03-23', '2026-03-23'), []);
});
