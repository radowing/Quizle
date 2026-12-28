'use strict';

// The database backup (scripts/backup-database.js) and what puts it back
// (scripts/restore-database.js).
//
// A backup is what the app's publishable key can read anyway: players,
// streaks and scores. PINs are never in it.

const crypto = require('crypto');

const PAGE_SIZE = 1000; // the most Supabase returns for one request

// Table → the columns that are saved, in the order they are restored
const TABLES = {
  users:  ['id', 'username', 'username_normalized', 'created_at', 'streak', 'streak_last'],
  scores: ['id', 'user_id', 'score', 'played_at'],
};

/** Every row of a table, a page at a time, ordered by id. */
async function readTable(table, { url, key, fetchImpl = fetch, pageSize = PAGE_SIZE }) {
  const rows = [];
  let expected = null;
  for (;;) {
    const query = new URLSearchParams({ select: TABLES[table].join(','), order: 'id', limit: pageSize });
    if (rows.length) query.set('id', `gt.${rows.at(-1).id}`);
    const res = await fetchImpl(`${url}/rest/v1/${table}?${query}`, { headers: { apikey: key, Prefer: 'count=exact' } });
    if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
    expected ??= Number(res.headers.get('content-range')?.split('/')[1]);
    const page = await res.json();
    if (!page.length) break;
    rows.push(...page);
  }
  // More is fine: someone saved a score meanwhile
  if (!(rows.length >= expected)) throw new Error(`${table}: got ${rows.length} rows, the database says ${expected}`);
  if (!rows.length) throw new Error(`${table} is empty`);
  return rows;
}

/** Reads the whole backup, and refuses to return one with something missing. */
async function readBackup(options) {
  // Scores first: a player who joins meanwhile can't leave a score without its player
  const scores  = await readTable('scores', options);
  const users   = await readTable('users', options);
  const known   = new Set(users.map(u => u.id));
  const orphans = scores.filter(s => !known.has(s.user_id)).length;
  if (orphans) throw new Error(`${orphans} score(s) belong to no player`);
  return { madeAt: new Date().toISOString(), users, scores };
}

/** The backup as JSON with one row per line, so two of them are easy to compare. */
function formatBackup({ madeAt, users, scores }) {
  const list = rows => `[\n${rows.map(r => `    ${JSON.stringify(r)}`).join(',\n')}\n  ]`;
  return `{\n  "madeAt": ${JSON.stringify(madeAt)},\n  "users": ${list(users)},\n  "scores": ${list(scores)}\n}\n`;
}

const sqlText = text => `'${text.replaceAll("'", "''")}'`;

/**
 * The SQL that puts back whatever is missing. What is in the database stays
 * as it is. Players it brings back get `pin`, since theirs isn't in the backup.
 */
function restoreSql({ madeAt, users, scores }, pin) {
  if (!/^\d{4}$/.test(pin)) throw new Error('The PIN must be exactly 4 digits');
  const pinHash = crypto.createHash('sha256').update(pin).digest('hex'); // like hashPIN() in js/save-flow.js
  const rowsOf  = (table, rows) =>
    `jsonb_populate_recordset(null::public.${table}, ${sqlText(JSON.stringify(rows))}::jsonb) r`;
  const columns = TABLES.users.join(', ');
  return `-- Quizle backup of ${madeAt}: ${users.length} players, ${scores.length} scores.
-- Adds what is missing and changes nothing that is there. Safe to run twice.
begin;

insert into public.users (${columns}, pin_hash) overriding system value
select ${columns}, ${sqlText(pinHash)}
from ${rowsOf('users', users)}
on conflict do nothing;

-- A player who has registered again under the same name has a new id: the old
-- one's scores can't be attached to anyone, and the last query counts them
insert into public.scores (${TABLES.scores.join(', ')}) overriding system value
select ${TABLES.scores.map(c => `r.${c}`).join(', ')}
from ${rowsOf('scores', scores)}
where exists (select 1 from public.users u where u.id = r.user_id)
on conflict do nothing;

commit;

select (select count(*) from public.users)  as players_now,
       ${users.length} as players_in_backup,
       (select count(*) from public.scores) as scores_now,
       ${scores.length} as scores_in_backup;
`;
}

module.exports = { TABLES, readTable, readBackup, formatBackup, restoreSql };
