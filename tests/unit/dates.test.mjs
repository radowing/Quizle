import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getTodayKey, addDaysToDateStr, daysBetween, getMondayOfDateStr, formatDateLabel, formatWeekRange,
} from '../../js/dates.js';

test('getTodayKey uses Europe/Athens, not UTC', () => {
  assert.equal(getTodayKey(new Date('2026-03-10T10:00:00Z')), '2026-03-10');
  assert.equal(getTodayKey(new Date('2026-03-10T22:30:00Z')), '2026-03-11'); // 00:30 in Athens
  assert.equal(getTodayKey(new Date('2026-07-01T20:59:00Z')), '2026-07-01'); // 23:59 summer time
  assert.equal(getTodayKey(new Date('2026-07-01T21:00:00Z')), '2026-07-02');
});

test('addDaysToDateStr crosses months, years and DST changes', () => {
  assert.equal(addDaysToDateStr('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysToDateStr('2026-03-01', -1), '2026-02-28');
  assert.equal(addDaysToDateStr('2028-02-28', 1), '2028-02-29');
  assert.equal(addDaysToDateStr('2026-03-28', 2), '2026-03-30');
});

test('daysBetween', () => {
  assert.equal(daysBetween('2026-03-09', '2026-03-10'), 1);
  assert.equal(daysBetween('2026-03-10', '2026-03-10'), 0);
  assert.equal(daysBetween('2026-03-10', '2026-03-01'), -9);
  assert.equal(daysBetween('2026-10-24', '2026-10-26'), 2); // across the DST change
});

test('getMondayOfDateStr', () => {
  assert.equal(getMondayOfDateStr('2026-03-09'), '2026-03-09'); // Monday
  assert.equal(getMondayOfDateStr('2026-03-12'), '2026-03-09');
  assert.equal(getMondayOfDateStr('2026-03-15'), '2026-03-09'); // Sunday
  assert.equal(getMondayOfDateStr('2027-01-01'), '2026-12-28');
});

test('date labels', () => {
  assert.equal(formatDateLabel('2026-03-10'), 'Mar 10, 2026');
  assert.equal(formatWeekRange('2026-03-09', '2026-03-15'), 'Mar 9 – Mar 15');
});
