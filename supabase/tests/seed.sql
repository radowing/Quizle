-- Deterministic test data, relative to today in Europe/Athens:
-- 8 players (one never played), ~240 days, more than 1000 scores, with ties.

insert into public.users (username, username_normalized, pin_hash)
select name, lower(name), 'x'
from unnest(array['Ann', 'bob', 'Cleo', 'dan', 'Eve', 'finn', 'Gus', 'Idle']) as name;

-- Every active player plays most days; scores 0–9 from a hash, so ties happen.
insert into public.scores (user_id, score, played_at)
select u.id,
       (abs(hashtext(u.username || d::text)) % 10),
       (d::date)::text::DATE_TYPE_PLACEHOLDER
from public.users u,
     generate_series((now() at time zone 'Europe/Athens')::date - 240,
                     (now() at time zone 'Europe/Athens')::date, interval '1 day') d
where u.username <> 'Idle'
  and abs(hashtext(u.username || 'skip' || d::text)) % 7 <> 0;

-- A forced tie for first place two weeks ago: Ann and bob play every day
-- of that week with full marks.
delete from public.scores
where played_at::date between (date_trunc('week', (now() at time zone 'Europe/Athens')::date) - interval '14 days')::date
                          and (date_trunc('week', (now() at time zone 'Europe/Athens')::date) - interval '8 days')::date
  and user_id in (select id from public.users where username in ('Ann', 'bob'));
insert into public.scores (user_id, score, played_at)
select u.id, 9, (d::date)::text::DATE_TYPE_PLACEHOLDER
from public.users u,
     generate_series(date_trunc('week', (now() at time zone 'Europe/Athens')::date) - interval '14 days',
                     date_trunc('week', (now() at time zone 'Europe/Athens')::date) - interval '8 days', interval '1 day') d
where u.username in ('Ann', 'bob');
