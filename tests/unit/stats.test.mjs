import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeDays, longestRun, categoryTotals, computeStats } from '../../js/stats.js';

const T = true, F = false;
const day = (d, answers, crossDevice = false) => ({ day: d, answers, crossDevice });

test('mergeDays counts each day once, oldest first, and prefers the saved score', () => {
  const days = mergeDays(
    [day('2026-03-02', [[T, T, F], [T, F, F], [T, T, T]]), day('2026-03-01', [[F, F, F], [F, F, F], [T, F, F]])],
    [{ day: '2026-03-02', score: 5 }, { day: '2026-02-27', score: 8 }],
  );
  assert.deepEqual(days.map(d => [d.day, d.score, d.total]), [
    ['2026-02-27', 8, 9],
    ['2026-03-01', 1, 9],
    ['2026-03-02', 5, 9],
  ]);
  assert.equal(days[0].answers, null);   // only known from Supabase
  assert.ok(days[2].answers);            // still has its answers for categories
});

test('mergeDays drops rebuilt answers of cross-device days and marks special days', () => {
  const days = mergeDays(
    [day('2026-03-03', [[T, T, T], [T, F, F], [F, F, F]], true)],
    [{ day: '2026-07-04', score: 11 }],
    ['2026-07-04'],
  );
  assert.equal(days[0].answers, null);
  assert.equal(days[0].score, 4);
  assert.equal(days[1].total, null);
});

test('longestRun finds the longest run of consecutive days, across months', () => {
  assert.equal(longestRun([]), 0);
  assert.equal(longestRun(['2026-03-01']), 1);
  assert.equal(longestRun(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-03', '2026-03-04']), 3);
});

test('categoryTotals adds up right answers per category name, best first', () => {
  const days = mergeDays([
    day('2026-03-01', [[T, T, T], [F, F, T], [T, F, F]]),
    day('2026-03-02', [[F, F, F], [T, T, T], [T, T, F]]),
    day('2026-03-03', [[T, T, T], [T, T, T], [T, T, T]], true), // no real answers
  ]);
  const totals = categoryTotals(days, {
    '2026-03-01': ['Geography', 'Music', 'Science'],
    '2026-03-02': ['Music', 'Geography', 'Science'],
    '2026-03-03': ['Geography', 'Music', 'Science'],
  });
  assert.deepEqual(totals.map(t => [t.name, t.right, t.total]), [
    ['Geography', 6, 6],
    ['Science', 3, 6],
    ['Music', 1, 6],
  ]);
});

test('computeStats: played, average and distribution use 9-question days only', () => {
  const days = mergeDays(
    [day('2026-03-01', [[T, T, T], [T, T, T], [T, F, F]]), day('2026-03-02', [[T, T, F], [T, F, F], [F, F, F]])],
    [{ day: '2026-07-04', score: 12 }, { day: '2026-03-03', score: 9 }],
    ['2026-07-04'],
  );
  const s = computeStats({ days, currentStreak: 2, today: '2026-03-03' });
  assert.equal(s.played, 4);
  assert.equal(s.average, (7 + 3 + 9) / 3);
  assert.deepEqual(s.distribution, [0, 0, 0, 1, 0, 0, 0, 1, 0, 1]);
  assert.equal(s.todayScore, 9);
  assert.equal(s.bestStreak, 3);
  assert.equal(s.currentStreak, 2);
});

test('computeStats: best and worst need 3 answers and a real difference', () => {
  const days = mergeDays([day('2026-03-01', [[T, T, T], [F, F, F], [T]])]);
  const s = computeStats({ days, categoriesByDay: { '2026-03-01': ['Geography', 'Music', 'Art'] } });
  assert.equal(s.best.name, 'Geography');
  assert.equal(s.worst.name, 'Music');  // Art has only 1 answer: not ranked

  const even = computeStats({ days: mergeDays([day('2026-03-01', [[T, F, T], [T, T, F]])]), categoriesByDay: { '2026-03-01': ['A', 'B'] } });
  assert.equal(even.best.name, 'A');
  assert.equal(even.worst, null);        // same percentage: no worst

  const none = computeStats({ days: [] });
  assert.equal(none.played, 0);
  assert.equal(none.average, null);
  assert.equal(none.best, null);
  assert.equal(none.bestStreak, 0);
});
