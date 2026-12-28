#!/usr/bin/env bash
# Builds the database from scratch on a local PostgreSQL (schema.sql and every
# migration), and tests it and the restore of a backup. Needs node, psql and a
# server reachable with the PG* variables (CI uses a postgres service container).
#   bash supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")"
PSQL=(psql -v ON_ERROR_STOP=1 -X -q)
export PGOPTIONS="${PGOPTIONS:-} -c client_min_messages=warning"

"${PSQL[@]}" -f setup.sql
"${PSQL[@]}" -f ../schema.sql
"${PSQL[@]}" -f seed.sql
# Twice each: every migration must be safe to re-run
for migration in ../migrations/*.sql; do
  "${PSQL[@]}" -f "$migration"
  "${PSQL[@]}" -f "$migration"
done
"${PSQL[@]}" -f assertions.sql
"${PSQL[@]}" -f pin_assertions.sql
"${PSQL[@]}" -f reminder_assertions.sql
checks=$("${PSQL[@]}" -A -F '|' -t -f ../checks/leaderboard_checks.sql)
echo "$checks" | sed 's/^/   /'
if echo "$checks" | grep -q '|f$'; then
  echo "❌ checks failed"; exit 1
fi
"${PSQL[@]}" -f ../checks/describe_tables.sql > /dev/null
bash restore_test.sh
echo "✅ database tests passed"
