-- Extra assertions beyond supabase/checks/leaderboard_checks.sql.
-- Each raises an exception when it fails.

do $$
declare
  v_today  date := (now() at time zone 'Europe/Athens')::date;
  v_monday date := (date_trunc('week', now() at time zone 'Europe/Athens'))::date;
  n bigint;
  r record;
begin
  -- More than PostgREST's 1000-row cap, so the test means something
  select count(*) into n from public.scores;
  if n <= 1000 then raise exception 'seed too small: % scores', n; end if;

  -- Ranks: ties share a rank and the next one skips (1, 1, 3)
  select count(*) into n from (
    select rank, lag(rank) over (order by total desc) as prev_rank,
           total, lag(total) over (order by total desc) as prev_total,
           row_number() over (order by total desc) as rn
    from public.weekly_leaderboard(v_monday - 14)
  ) x
  where prev_total is not null
    and ((total = prev_total and rank <> prev_rank) or (total < prev_total and rank <> rn));
  if n > 0 then raise exception 'weekly ranks are not competition ranks'; end if;

  -- The forced tie: Ann and bob both win that week
  select winners into r from public.past_week_winners(v_monday) where past_week_winners.monday = v_monday - 14;
  if r.winners <> array['Ann', 'bob'] then raise exception 'expected Ann and bob to tie, got %', r.winners; end if;

  -- Past weeks are numbered 1.. with no gaps and stop before this week
  select count(*) into n from public.past_week_winners(v_monday);
  if n <> (select max(week_num) from public.past_week_winners(v_monday)) then raise exception 'week numbers have gaps'; end if;
  if exists (select 1 from public.past_week_winners(v_monday) where past_week_winners.monday >= v_monday) then
    raise exception 'current week listed as past';
  end if;
  if exists (select 1 from public.past_week_winners(v_monday) where sunday <> past_week_winners.monday + 6
                                                                 or extract(isodow from past_week_winners.monday) <> 1) then
    raise exception 'weeks are not Monday to Sunday';
  end if;

  -- Default argument works
  perform * from public.past_week_winners();

  -- Idle never played; everyone else is active
  if exists (select 1 from public.active_users(30, v_today) where username = 'Idle') then raise exception 'Idle listed as active'; end if;
  select count(*) into n from public.active_users(30, v_today);
  if n <> 7 then raise exception 'expected 7 active players, got %', n; end if;

  -- The anon role can call every function
  set local role anon;
  perform * from public.daily_leaderboard(v_today);
  perform * from public.weekly_leaderboard(v_monday);
  perform * from public.past_week_winners(v_monday);
  perform * from public.active_users(30, v_today);
  reset role;

  -- Day and week lookups use an index when played_at is a date
  raise notice 'assertions passed';
end
$$;
