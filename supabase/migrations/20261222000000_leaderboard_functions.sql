-- ─────────────────────────────────────────────────────────────────
-- Leaderboards computed in the database (Phase 5)
--
-- Until now the app downloaded rows of `scores` and added them up in the
-- browser. PostgREST returns at most 1000 rows per request, so once the
-- table grew past that the past-week winners (and later the weekly totals)
-- would be silently wrong. These functions do the work in SQL and return
-- only the finished, ranked rows.
--
--   daily_leaderboard(day)                 scores of one day, ranked
--   weekly_leaderboard(monday)             totals for Monday–Sunday, ranked
--   past_week_winners(current_monday)      every full week before this one,
--                                          with its winner(s)
--   active_users(days, today)              players who played recently
--
-- Ranks use rank(): ties share a rank and the next rank is skipped (1, 1, 3).
-- Dates are passed in by the app, which works in Europe/Athens.
--
-- The functions run with the caller's rights (SECURITY INVOKER), so they
-- read exactly what the anon key could already read.
--
-- Safe to run more than once. Run it in the Supabase SQL editor BEFORE
-- deploying the app version that calls these functions.
-- ─────────────────────────────────────────────────────────────────

-- ── Indexes ──────────────────────────────────────────────────────
-- Day and week lookups filter on played_at.
create index if not exists scores_played_at_idx on public.scores (played_at);

-- One score per player per day. Added only when the data already allows it;
-- otherwise a warning says how many duplicates there are and a plain index
-- is created instead. supabase/checks/leaderboard_checks.sql lists them.
do $$
declare
  has_unique boolean;
  duplicates bigint;
begin
  select exists (
    select 1
    from pg_index i
    where i.indrelid = 'public.scores'::regclass
      and i.indisunique
      and i.indnkeyatts = 2
      and (select array_agg(a.attname::text order by a.attname)
           from pg_attribute a
           where a.attrelid = i.indrelid and a.attnum = any (i.indkey)) = array['played_at', 'user_id']
  ) into has_unique;

  if has_unique then
    raise notice 'scores already has a unique (user_id, played_at) index.';
    return;
  end if;

  select count(*) into duplicates
  from (select 1 from public.scores group by user_id, played_at having count(*) > 1) d;

  if duplicates = 0 then
    alter table public.scores
      add constraint scores_user_id_played_at_key unique (user_id, played_at);
    raise notice 'Added unique (user_id, played_at) to scores.';
  else
    create index if not exists scores_user_id_played_at_idx on public.scores (user_id, played_at);
    raise warning '% player-days have more than one score, so (user_id, played_at) was not made unique. '
                  'A plain index was created instead.', duplicates;
  end if;
end
$$;

-- ── Daily leaderboard ────────────────────────────────────────────
create or replace function public.daily_leaderboard(day date)
returns table (
  user_id  public.users.id%type,
  username public.users.username%type,
  score    public.scores.score%type,
  rank     bigint
)
language sql
stable
set search_path = ''
as $$
  select u.id, u.username, s.score,
         rank() over (order by s.score desc)
  from public.scores s
  join public.users u on u.id = s.user_id
  where s.played_at::date = day
  order by s.score desc, u.username
$$;

-- ── Weekly leaderboard (Monday to Sunday) ────────────────────────
create or replace function public.weekly_leaderboard(monday date)
returns table (
  user_id  public.users.id%type,
  username public.users.username%type,
  total    bigint,
  rank     bigint
)
language sql
stable
set search_path = ''
as $$
  select u.id, u.username, t.total,
         rank() over (order by t.total desc)
  from (
    select s.user_id, sum(s.score)::bigint as total
    from public.scores s
    where s.played_at::date between monday and monday + 6
    group by s.user_id
  ) t
  join public.users u on u.id = t.user_id
  order by t.total desc, u.username
$$;

-- ── Past weeks and their winners ─────────────────────────────────
-- Every Monday–Sunday week from the one with the first score up to, but not
-- including, the week of current_monday, numbered from 1. Weeks without
-- scores are listed with no winners. Several winners when tied.
create or replace function public.past_week_winners(
  current_monday date default (date_trunc('week', now() at time zone 'Europe/Athens'))::date
)
returns table (
  week_num  bigint,
  monday    date,
  sunday    date,
  winners   text[],
  top_total bigint
)
language sql
stable
set search_path = ''
as $$
  with first_week as (
    select (date_trunc('week', min(s.played_at::date)))::date as monday
    from public.scores s
  ),
  weeks as (
    select row_number() over (order by w.monday) as week_num,
           w.monday::date as monday,
           (w.monday + interval '6 days')::date as sunday
    from first_week f,
         generate_series(f.monday, current_monday - 7, interval '7 days') as w(monday)
    where f.monday is not null
  ),
  totals as (
    select (date_trunc('week', s.played_at::date))::date as monday,
           s.user_id,
           sum(s.score)::bigint as total
    from public.scores s
    join public.users u on u.id = s.user_id
    where s.played_at::date < current_monday
    group by 1, 2
  ),
  ranked as (
    select t.*, rank() over (partition by t.monday order by t.total desc) as rnk
    from totals t
  )
  select w.week_num, w.monday, w.sunday,
         coalesce(array_agg(u.username::text order by u.username) filter (where r.user_id is not null), '{}'),
         max(r.total)
  from weeks w
  left join ranked r on r.monday = w.monday and r.rnk = 1
  left join public.users u on u.id = r.user_id
  group by w.week_num, w.monday, w.sunday
  order by w.week_num
$$;

-- ── Active players (for the save-score player list) ──────────────
create or replace function public.active_users(
  days  integer default 30,
  today date    default (now() at time zone 'Europe/Athens')::date
)
returns table (
  user_id  public.users.id%type,
  username public.users.username%type
)
language sql
stable
set search_path = ''
as $$
  select u.id, u.username
  from public.users u
  where exists (
    select 1 from public.scores s
    where s.user_id = u.id
      and s.played_at::date >= today - days
  )
  order by lower(u.username)
$$;

grant execute on function public.daily_leaderboard(date)   to anon, authenticated;
grant execute on function public.weekly_leaderboard(date)  to anon, authenticated;
grant execute on function public.past_week_winners(date)   to anon, authenticated;
grant execute on function public.active_users(integer, date) to anon, authenticated;

-- Make the new functions visible to the API right away.
notify pgrst, 'reload schema';
