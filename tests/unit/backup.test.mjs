import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { readBackup, formatBackup, restoreSql, TABLES } = createRequire(import.meta.url)('../../scripts/lib/backup.js');

const id = n => String(n).padStart(4, '0');
const users  = n => Array.from({ length: n }, (_, i) => ({ id: id(i), username: `Player ${i}` }));
const scores = n => Array.from({ length: n }, (_, i) => ({ id: id(i), user_id: id(0), score: i % 10 }));

/** A database that returns at most `max` rows at a time, like Supabase. */
function fakeDatabase(tables, { max = 1000, count = {} } = {}) {
  const urls = [];
  const fetchImpl = async url => {
    urls.push(url);
    const { pathname, searchParams } = new URL(url);
    const table = pathname.split('/').at(-1);
    const after = searchParams.get('id')?.replace('gt.', '') ?? '';
    const page  = tables[table].filter(r => r.id > after).slice(0, Math.min(max, Number(searchParams.get('limit'))));
    return new Response(JSON.stringify(page), { headers: { 'content-range': `0-0/${count[table] ?? tables[table].length}` } });
  };
  return { urls, options: { url: 'https://db.example', key: 'k', fetchImpl } };
}

test('a backup has every row, past the 1000 that one request returns', async () => {
  const { options, urls } = fakeDatabase({ users: users(3), scores: scores(2500) });
  const backup = await readBackup(options);
  assert.equal(backup.users.length, 3);
  assert.deepEqual(backup.scores, scores(2500));
  assert.ok(urls.every(u => !u.includes('pin')));
});

test('it also gets every row when the database returns shorter pages than asked for', async () => {
  const { options } = fakeDatabase({ users: users(3), scores: scores(250) }, { max: 100 });
  assert.equal((await readBackup(options)).scores.length, 250);
});

test('no backup when something is missing', async () => {
  const refuses = (db, message) => assert.rejects(readBackup(db.options), message);
  await refuses(fakeDatabase({ users: users(3), scores: scores(5) }, { count: { scores: 6 } }), /got 5 rows, the database says 6/);
  await refuses(fakeDatabase({ users: [], scores: scores(5) }), /users is empty/);
  await refuses(fakeDatabase({ users: users(3), scores: [{ id: '1', user_id: 'gone' }] }), /belong to no player/);
});

test('the file is JSON with one row per line, and has no PINs', () => {
  const text = formatBackup({ madeAt: '2026-12-28T00:00:00Z', users: users(2), scores: scores(3) });
  assert.deepEqual(JSON.parse(text).scores, scores(3));
  assert.equal(text.split('\n').filter(l => l.includes('"id"')).length, 5);
  assert.ok(!Object.values(TABLES).flat().some(c => c.includes('pin')));
});

test('restoring needs a 4-digit PIN and quotes names safely', () => {
  const backup = { madeAt: 'x', users: [{ id: '1', username: "O'Neil'); drop table users; --" }], scores: scores(1) };
  assert.throws(() => restoreSql(backup, '12345'), /4 digits/);
  assert.match(restoreSql(backup, '1234'), /O''Neil''\); drop table users; --/);
  assert.match(restoreSql(backup, '1234'), /03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4/);
});
