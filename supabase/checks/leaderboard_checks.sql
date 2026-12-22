-- ─────────────────────────────────────────────────────────────────
-- Leaderboard checks: run in the Supabase SQL editor after the migration
-- supabase/migrations/20261222000000_leaderboard_functions.sql.
--
-- It works out every leaderboard a second, independent way (plain GROUP BY
-- and counting, the way the old app code did it, but without the 1000-row
-- limit) and compares it with what the new functions return.
--
-- Expected result: every row has ok = true and mismatches = 0.
-- The "scores rows" line shows how many rows the table has: above 1000, the
-- old app was already missing data in the past leaderboards.
-- Read-only: it changes nothing.
-- ─────────────────────────────────────────────────────────────────

with params as (
  select (now() at time zone 'Europe/Athens')::date as today,
         (date_trunc('week', now() at time zone 'Europe/Athens'))::date as monday
),

-- Today: one row per score, rank = 1 + number of higher scores
daily_expected as (
  select s.user_id::text as user_id, u.username::text as username, s.score::bigint as score,
         1 + (select count(*) from public.scores s2 join public.users u2 on u2.id = s2.user_id, params p
              where s2.played_at::date = p.today and s2.score > s.score) as rank
  from public.scores s join public.users u on u.id = s.user_id, params p
  where s.played_at::date = p.today
),
daily_actual as (
  select d.user_id::text, d.username::text, d.score::bigint, d.rank
  from params p, public.daily_leaderboard(p.today) d
),

-- This week: totals per player since Monday
weekly_totals as (
  select s.user_id, u.username, sum(s.score)::bigint as total
  from public.scores s join public.users u on u.id = s.user_id, params p
  where s.played_at::date >= p.monday
  group by s.user_id, u.username
),
weekly_expected as (
  select t.user_id::text as user_id, t.username::text as username, t.total,
         1 + (select count(*) from weekly_totals t2 where t2.total > t.total) as rank
  from weekly_totals t
),
weekly_actual as (
  select w.user_id::text, w.username::text, w.total, w.rank
  from params p, public.weekly_leaderboard(p.monday) w
),

-- Past weeks: the player(s) with the top total in each full week
past_totals as (
  select (date_trunc('week', s.played_at::date))::date as monday, u.username::text as username,
         sum(s.score)::bigint as total
  from public.scores s join public.users u on u.id = s.user_id, params p
  where s.played_at::date < p.monday
  group by 1, s.user_id, u.username
),
past_expected as (
  select t.monday, array_agg(t.username order by t.username) as winners
  from past_totals t
  where t.total = (select max(t2.total) from past_totals t2 where t2.monday = t.monday)
  group by t.monday
),
past_actual as (
  select w.monday, w.winners
  from params p, public.past_week_winners(p.monday) w
  where cardinality(w.winners) > 0
),

-- Active players: anyone with a score in the last 30 days
active_expected as (
  select distinct u.id::text as user_id, u.username::text as username
  from public.scores s join public.users u on u.id = s.user_id, params p
  where s.played_at::date >= p.today - 30
),
active_actual as (
  select a.user_id::text, a.username::text
  from params p, public.active_users(30, p.today) a
),

results as (
  select 1 as n, 'daily leaderboard (today)' as check_name,
         (select count(*) from daily_expected) as expected_rows,
         (select count(*) from daily_actual) as function_rows,
         (select count(*) from ((select * from daily_expected except all select * from daily_actual)
                         union all (select * from daily_actual except all select * from daily_expected)) x) as mismatches
  union all
  select 2, 'weekly leaderboard (this week)',
         (select count(*) from weekly_expected), (select count(*) from weekly_actual),
         (select count(*) from ((select * from weekly_expected except all select * from weekly_actual)
                         union all (select * from weekly_actual except all select * from weekly_expected)) x)
  union all
  select 3, 'past week winners',
         (select count(*) from past_expected), (select count(*) from past_actual),
         (select count(*) from ((select * from past_expected except all select * from past_actual)
                         union all (select * from past_actual except all select * from past_expected)) x)
  union all
  select 4, 'active players (30 days)',
         (select count(*) from active_expected), (select count(*) from active_actual),
         (select count(*) from ((select * from active_expected except all select * from active_actual)
                         union all (select * from active_actual except all select * from active_expected)) x)
  union all
  select 5, 'scores rows (info: above 1000 the old app missed data)',
         (select count(*) from public.scores), null, 0
  union all
  select 6, 'player-days with more than one score (should be 0)',
         0, (select count(*) from (select 1 from public.scores group by user_id, played_at having count(*) > 1) d), 0
)
select check_name, expected_rows, function_rows, mismatches,
       (mismatches = 0 and (n >= 5 or expected_rows = function_rows) and (n <> 6 or function_rows = 0)) as ok
from results
order by n;
