// The generator's command line on a folder of its own, with the real banks.

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addDaysToDateStr, getTodayKey } from '../../js/dates.js';

const SCRIPT = fileURLToPath(new URL('../../scripts/generate-questions.js', import.meta.url));

function folderWithDay(t, date) {
  const dir = mkdtempSync(join(tmpdir(), 'quizle-questions-'));
  t.after(() => rmSync(dir, { recursive: true }));
  writeFileSync(join(dir, `${date}.json`), JSON.stringify({ date, categories: [] }));
  return dir;
}

const run   = (dir, ...args) => spawnSync(process.execPath, [SCRIPT, '--questions-dir', dir, ...args], { encoding: 'utf8' });
const dates = dir => readdirSync(dir).sort().map(f => f.replace('.json', ''));

test('--ready tops up to that many days after today, and then adds nothing', t => {
  const today = getTodayKey();
  const dir   = folderWithDay(t, addDaysToDateStr(today, 1));
  assert.equal(run(dir, '--ready', '4').status, 0);
  assert.deepEqual(dates(dir), [1, 2, 3, 4].map(n => addDaysToDateStr(today, n)));

  const { categories } = JSON.parse(readFileSync(join(dir, `${addDaysToDateStr(today, 4)}.json`), 'utf8'));
  assert.equal(categories.length, 3);
  assert.ok(categories.every(c => c.questions.length === 3));

  assert.equal(run(dir, '--ready', '4').status, 0);
  assert.equal(dates(dir).length, 4);
});

test('--ready catches up after missed runs, from the last day there is', t => {
  const today = getTodayKey();
  const dir   = folderWithDay(t, addDaysToDateStr(today, -2));
  assert.equal(run(dir, '--ready', '2').status, 0);
  assert.deepEqual(dates(dir), [-2, -1, 0, 1, 2].map(n => addDaysToDateStr(today, n)));
});

test('--days and --ready together are refused', t => {
  const dir = folderWithDay(t, getTodayKey());
  assert.equal(run(dir, '--ready', '4', '--days', '2').status, 1);
  assert.equal(dates(dir).length, 1);
});
