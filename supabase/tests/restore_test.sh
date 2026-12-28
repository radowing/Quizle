#!/usr/bin/env bash
# A backup must come back whole: takes one from the seeded database, loses
# data in two ways and restores it with scripts/restore-database.js.
# Called by run.sh, which sets up the database.
set -euo pipefail
cd "$(dirname "$0")"
PSQL=(psql -v ON_ERROR_STOP=1 -X -q)
dir=$(mktemp -d); trap 'rm -rf "$dir"' EXIT

# Same shape as scripts/backup-database.js, which reads it through the API
snapshot() {
  "${PSQL[@]}" -A -t <<'SQL'
select jsonb_build_object(
  'madeAt', 'test',
  'users',  (select jsonb_agg(jsonb_build_object('id', id, 'username', username, 'username_normalized', username_normalized,
                                                 'created_at', created_at, 'streak', streak, 'streak_last', streak_last) order by id) from public.users),
  'scores', (select jsonb_agg(jsonb_build_object('id', id, 'user_id', user_id, 'score', score, 'played_at', played_at) order by id) from public.scores));
SQL
}
expect_same() {
  snapshot > "$dir/after.json"
  cmp -s "$dir/before.json" "$dir/after.json" || { echo "❌ restore: $1"; exit 1; }
}
count() { "${PSQL[@]}" -A -t -c "$1"; }

"${PSQL[@]}" -c "insert into public.users (username, username_normalized, pin_hash, streak) values ('O''Neil \\\"Ζωή\\\" 🔥', 'o''neil \\\"ζωή\\\" 🔥', 'x', 7)"
snapshot > "$dir/before.json"
node ../../scripts/restore-database.js "$dir/before.json" 4821 > "$dir/restore.sql"

# Everything is gone
"${PSQL[@]}" -c "delete from public.scores; delete from public.users"
"${PSQL[@]}" -f "$dir/restore.sql" > /dev/null
expect_same "not everything came back"
ok=$(count "select (public.check_pin('ann', encode(sha256('4821'), 'hex')) ->> 'ok')")
[ "$ok" = true ] || { echo "❌ restore: the new PIN doesn't work"; exit 1; }

# Only some is gone: what is there stays, PINs included
"${PSQL[@]}" -c "update public.users set pin_hash = 'own' where username = 'bob';
                 delete from public.scores where score > 4"
"${PSQL[@]}" -f "$dir/restore.sql" > /dev/null
"${PSQL[@]}" -f "$dir/restore.sql" > /dev/null
expect_same "the missing scores didn't come back"
[ "$(count "select pin_hash from public.users where username = 'bob'")" = own ] || { echo "❌ restore: it changed a PIN"; exit 1; }
echo "   restore ok"
